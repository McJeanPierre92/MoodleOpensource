import { Injectable } from '@nestjs/common';
import { GradeAggregation } from '@prisma/client';

interface GradeInput {
  gradeItemId: string;
  categoryId: string | null;
  maxGrade: number;
  weight: number;
  aggregation: GradeAggregation;
  dropLowest: number;
  studentRawGrade: number | null;
  isOverridden: boolean;
  overrideGrade: number | null;
}

interface CategoryNode {
  id: string;
  name: string;
  weight: number;
  aggregation: GradeAggregation;
  dropLowest: number;
  items: GradeInput[];
  children: CategoryNode[];
}

export interface GradebookResult {
  finalGrade: number | null;
  maxPossibleGrade: number;
  categoryBreakdown: Array<{
    categoryId: string;
    categoryName: string;
    calculatedGrade: number | null;
    weight: number;
    contribution: number | null;
  }>;
  itemBreakdown: Array<{
    gradeItemId: string;
    gradeItemName: string;
    rawGrade: number | null;
    normalizedGrade: number | null;
    weight: number;
    contribution: number | null;
  }>;
}

@Injectable()
export class GradeCalculatorService {
  /**
   * Calcula la nota final del curso recorriendo el árbol de categorías.
   * `items` y `categories` ya deben estar filtrados por curso.
   */
  calculate(
    categories: CategoryNode[],
    maxPossibleGrade: number,
    itemNames: Map<string, string>,
    categoryNames: Map<string, string>,
  ): GradebookResult {
    const result: GradebookResult = {
      finalGrade: null,
      maxPossibleGrade,
      categoryBreakdown: [],
      itemBreakdown: [],
    };

    const rootCategory: CategoryNode = {
      id: 'root',
      name: 'root',
      weight: 1.0,
      aggregation: GradeAggregation.WEIGHTED_MEAN,
      dropLowest: 0,
      items: [],
      children: categories,
    };

    this.calculateCategory(rootCategory, result, itemNames, categoryNames);

    result.finalGrade =
      result.finalGrade !== null
        ? Math.round(result.finalGrade * maxPossibleGrade * 100) / 100
        : null;

    return result;
  }

  private calculateCategory(
    category: CategoryNode,
    result: GradebookResult,
    itemNames: Map<string, string>,
    categoryNames: Map<string, string>,
  ): number | null {
    const allItems: Array<{
      value: number | null;
      weight: number;
      name: string;
      id: string;
      type: 'item' | 'category';
    }> = [];

    // 1. Calcular ítems directos
    for (const item of category.items) {
      const effective =
        item.isOverridden && item.overrideGrade !== null
          ? item.overrideGrade
          : item.studentRawGrade;

      const normalized =
        effective !== null ? effective / item.maxGrade : null;

      result.itemBreakdown.push({
        gradeItemId: item.gradeItemId,
        gradeItemName: itemNames.get(item.gradeItemId) || item.gradeItemId,
        rawGrade: effective,
        normalizedGrade: normalized,
        weight: item.weight,
        contribution: null,
      });

      allItems.push({
        value: normalized,
        weight: item.weight,
        name: item.gradeItemId,
        id: item.gradeItemId,
        type: 'item',
      });
    }

    // 2. Recursar sub-categorías
    for (const child of category.children) {
      const childValue = this.calculateCategory(child, result, itemNames, categoryNames);
      allItems.push({
        value: childValue,
        weight: child.weight,
        name: child.id,
        id: child.id,
        type: 'category',
      });

      result.categoryBreakdown.push({
        categoryId: child.id,
        categoryName: categoryNames.get(child.id) || child.id,
        calculatedGrade: childValue,
        weight: child.weight,
        contribution: null,
      });
    }

    // 3. Aplicar dropLowest
    if (category.dropLowest > 0) {
      const graded = allItems
        .filter((i) => i.value !== null)
        .sort((a, b) => (a.value ?? 0) - (b.value ?? 0));

      const toDrop = Math.min(category.dropLowest, graded.length - 1);
      const droppedIds = new Set(graded.slice(0, toDrop).map((i) => i.id));

      for (const item of allItems) {
        if (droppedIds.has(item.id)) item.weight = 0;
      }
    }

    // 4. Agregar
    const aggregated = this.aggregate(
      allItems.filter((i) => i.weight > 0),
      category.aggregation,
    );

    // 5. Contribuciones
    const totalWeight = this.sumWeights(allItems.filter((i) => i.weight > 0));
    for (const item of allItems) {
      if (item.value !== null && aggregated !== null && totalWeight > 0) {
        const contribution = (item.value * item.weight) / totalWeight;
        if (item.type === 'item') {
          const bd = result.itemBreakdown.find((b) => b.gradeItemId === item.id);
          if (bd) bd.contribution = contribution;
        } else {
          const bd = result.categoryBreakdown.find((b) => b.categoryId === item.id);
          if (bd) bd.contribution = contribution;
        }
      }
    }

    return aggregated;
  }

  private aggregate(
    items: Array<{ value: number | null; weight: number }>,
    method: GradeAggregation,
  ): number | null {
    const valid = items.filter((i) => i.value !== null);
    if (valid.length === 0) return null;

    switch (method) {
      case GradeAggregation.MEAN:
        return valid.reduce((s, i) => s + (i.value ?? 0), 0) / valid.length;
      case GradeAggregation.WEIGHTED_MEAN: {
        const total = this.sumWeights(valid);
        if (total === 0) return null;
        return valid.reduce((s, i) => s + (i.value ?? 0) * i.weight, 0) / total;
      }
      case GradeAggregation.SUM:
        return valid.reduce((s, i) => s + (i.value ?? 0), 0);
      case GradeAggregation.MIN:
        return Math.min(...valid.map((i) => i.value ?? 0));
      case GradeAggregation.MAX:
        return Math.max(...valid.map((i) => i.value ?? 0));
      case GradeAggregation.MODE: {
        const freq = new Map<number, number>();
        for (const i of valid) {
          const v = i.value ?? 0;
          freq.set(v, (freq.get(v) || 0) + 1);
        }
        let maxFreq = 0;
        let mode = valid[0].value ?? 0;
        for (const [val, count] of freq) {
          if (count > maxFreq) {
            maxFreq = count;
            mode = val;
          }
        }
        return mode;
      }
      case GradeAggregation.NATURAL:
        return valid.reduce((s, i) => s + (i.value ?? 0), 0);
      default:
        return null;
    }
  }

  private sumWeights(items: Array<{ weight: number }>): number {
    return items.reduce((s, i) => s + i.weight, 0);
  }
}
