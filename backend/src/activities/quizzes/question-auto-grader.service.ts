import { Injectable } from '@nestjs/common';
import { Prisma, QuestionType } from '@prisma/client';

interface GradingResult {
  score: number;
  isCorrect: boolean;
  feedback: string;
  needsManualGrading: boolean;
}

interface GradingContext {
  question: {
    id: string;
    type: QuestionType;
    defaultPoints: number;
    config: Prisma.JsonValue;
    options: Array<{
      id: string;
      text: string;
      isCorrect: boolean;
      value: number | null;
      feedback: string | null;
    }>;
  };
  responseData: Record<string, any>;
  quizQuestionPoints: number | null;
}

@Injectable()
export class QuestionAutoGraderService {
  grade(ctx: GradingContext): GradingResult {
    const maxPoints = ctx.quizQuestionPoints ?? ctx.question.defaultPoints;
    const config = (ctx.question.config as Record<string, any>) ?? {};

    switch (ctx.question.type) {
      case QuestionType.MULTIPLE_CHOICE:
        return this.gradeMultipleChoice(ctx, maxPoints);
      case QuestionType.TRUE_FALSE:
        return this.gradeTrueFalse(ctx, maxPoints);
      case QuestionType.SHORT_ANSWER:
        return this.gradeShortAnswer(ctx, maxPoints);
      case QuestionType.ESSAY:
        return this.gradeEssay(maxPoints);
      case QuestionType.MATCHING:
        return this.gradeMatching(ctx, maxPoints);
      case QuestionType.NUMERICAL:
        return this.gradeNumerical(ctx, maxPoints);
      case QuestionType.CALCULATED:
        return this.gradeCalculated(ctx, maxPoints);
      case QuestionType.DRAG_DROP:
        return this.gradeDragDrop(ctx, maxPoints);
      case QuestionType.FILL_IN_BLANKS:
        return this.gradeFillInBlanks(ctx, maxPoints);
      default:
        return {
          score: 0,
          isCorrect: false,
          feedback: 'Tipo no soportado',
          needsManualGrading: true,
        };
    }
  }

  private gradeMultipleChoice(ctx: GradingContext, max: number): GradingResult {
    const config = (ctx.question.config as Record<string, any>) ?? {};
    const { singleAnswer } = config;

    // Aceptar tanto { selectedOptionIds: [...] } (legacy)
    // como { optionId: '...', value: '...' } (formato frontend)
    let selected: string[] = [];
    if (Array.isArray(ctx.responseData.selectedOptionIds)) {
      selected = ctx.responseData.selectedOptionIds;
    } else if (ctx.responseData.optionId) {
      selected = [String(ctx.responseData.optionId)];
    } else if (ctx.responseData.optionIds) {
      selected = ctx.responseData.optionIds;
    }

    const correctIds = ctx.question.options.filter((o) => o.isCorrect).map((o) => o.id);

    if (singleAnswer || selected.length <= 1) {
      const isCorrect = selected.length === 1 && correctIds.includes(selected[0]);
      return {
        score: isCorrect ? max : 0,
        isCorrect,
        feedback: isCorrect
          ? 'Correcto'
          : ctx.question.options.find((o) => o.isCorrect)?.feedback || 'Incorrecto',
        needsManualGrading: false,
      };
    }

    const correctSel = selected.filter((id) => correctIds.includes(id)).length;
    const incorrectSel = selected.filter((id) => !correctIds.includes(id)).length;
    const missedCorrect = correctIds.length - correctSel;

    if (incorrectSel === 0 && missedCorrect === 0) {
      return { score: max, isCorrect: true, feedback: 'Correcto', needsManualGrading: false };
    }
    return { score: 0, isCorrect: false, feedback: 'Incorrecto', needsManualGrading: false };
  }

  private gradeTrueFalse(ctx: GradingContext, max: number): GradingResult {
    const correct = ctx.question.options.find((o) => o.isCorrect);
    if (!correct) {
      return { score: 0, isCorrect: false, feedback: 'Error de configuración', needsManualGrading: true };
    }
    const isCorrect = ctx.responseData.selectedOptionId === correct.id;
    return {
      score: isCorrect ? max : 0,
      isCorrect,
      feedback: isCorrect ? 'Correcto' : 'Incorrecto',
      needsManualGrading: false,
    };
  }

  private gradeShortAnswer(ctx: GradingContext, max: number): GradingResult {
    const text = (ctx.responseData.text || '').trim().toLowerCase();
    const accepted = ctx.question.options
      .filter((o) => o.isCorrect)
      .map((o) => o.text.trim().toLowerCase());

    if (accepted.includes(text)) {
      return { score: max, isCorrect: true, feedback: 'Correcto', needsManualGrading: false };
    }

    // Fuzzy
    const threshold = (ctx.question.config as any)?.fuzzyThreshold ?? 0.85;
    const best = Math.max(...accepted.map((a) => this.similarity(text, a)));
    if (best >= threshold) {
      return {
        score: Math.round(max * best * 100) / 100,
        isCorrect: best >= 0.9,
        feedback: `Similitud ${Math.round(best * 100)}%`,
        needsManualGrading: false,
      };
    }
    return { score: 0, isCorrect: false, feedback: 'Incorrecto', needsManualGrading: false };
  }

  private gradeEssay(_max: number): GradingResult {
    return { score: 0, isCorrect: false, feedback: 'Requiere calificación manual', needsManualGrading: true };
  }

  private gradeMatching(ctx: GradingContext, max: number): GradingResult {
    const pairs: Array<{ optionId: string; matchValue: string }> = ctx.responseData.pairs ?? [];
    const totalCorrectPairs = ctx.question.options.filter((o) => o.isCorrect).length;
    if (totalCorrectPairs === 0) {
      return { score: 0, isCorrect: false, feedback: 'Error de configuración', needsManualGrading: true };
    }
    let correct = 0;
    for (const p of pairs) {
      const opt = ctx.question.options.find((o) => o.id === p.optionId);
      if (opt && opt.value !== null && String(opt.value) === p.matchValue) correct++;
    }
    const score = Math.round((correct / totalCorrectPairs) * max * 100) / 100;
    return {
      score,
      isCorrect: correct === totalCorrectPairs,
      feedback: `${correct}/${totalCorrectPairs} pares correctos`,
      needsManualGrading: false,
    };
  }

  private gradeNumerical(ctx: GradingContext, max: number): GradingResult {
    const value = parseFloat(ctx.responseData.value);
    const tolerance = (ctx.question.config as any)?.tolerance ?? 0.01;
    if (isNaN(value)) {
      return { score: 0, isCorrect: false, feedback: 'Respuesta no numérica', needsManualGrading: false };
    }
    for (const opt of ctx.question.options.filter((o) => o.isCorrect)) {
      const expected = opt.value ?? parseFloat(opt.text);
      if (isNaN(expected)) continue;
      if (Math.abs(value - expected) <= tolerance) {
        return { score: max, isCorrect: true, feedback: 'Correcto', needsManualGrading: false };
      }
    }
    return { score: 0, isCorrect: false, feedback: 'Incorrecto', needsManualGrading: false };
  }

  private gradeCalculated(ctx: GradingContext, max: number): GradingResult {
    const value = parseFloat(ctx.responseData.value);
    const expected = ctx.responseData.expectedValue;
    const tolerance = (ctx.question.config as any)?.tolerance ?? 0.01;
    if (isNaN(value) || expected === undefined) {
      return { score: 0, isCorrect: false, feedback: 'Error en la respuesta', needsManualGrading: true };
    }
    const isCorrect = Math.abs(value - expected) <= tolerance;
    return {
      score: isCorrect ? max : 0,
      isCorrect,
      feedback: isCorrect ? 'Correcto' : `Esperado: ${expected}`,
      needsManualGrading: false,
    };
  }

  private gradeDragDrop(ctx: GradingContext, max: number): GradingResult {
    const placements: Array<{ itemId: string; zoneId: string }> = ctx.responseData.placements ?? [];
    const zones: Array<{ id: string; expectedItemId: string }> = ((ctx.question.config as any)?.zones) ?? [];
    if (zones.length === 0) {
      return { score: 0, isCorrect: false, feedback: 'Error de configuración', needsManualGrading: true };
    }
    let correct = 0;
    for (const zone of zones) {
      const p = placements.find((pl) => pl.zoneId === zone.id);
      if (p && p.itemId === zone.expectedItemId) correct++;
    }
    return {
      score: Math.round((correct / zones.length) * max * 100) / 100,
      isCorrect: correct === zones.length,
      feedback: `${correct}/${zones.length} correctos`,
      needsManualGrading: false,
    };
  }

  private gradeFillInBlanks(ctx: GradingContext, max: number): GradingResult {
    const answers: Array<{ blankId: string; text: string }> = ctx.responseData.answers ?? [];
    const blanks: Array<{ id: string; acceptedAnswers: string[] }> = ((ctx.question.config as any)?.blanks) ?? [];
    if (blanks.length === 0) {
      return { score: 0, isCorrect: false, feedback: 'Error de configuración', needsManualGrading: true };
    }
    const caseSensitive = ((ctx.question.config as any)?.caseSensitive) ?? false;
    let correct = 0;
    for (const blank of blanks) {
      const a = answers.find((ans) => ans.blankId === blank.id);
      if (!a) continue;
      const studentText = caseSensitive ? a.text.trim() : a.text.trim().toLowerCase();
      const accepted = blank.acceptedAnswers.map((t) =>
        caseSensitive ? t : t.toLowerCase(),
      );
      if (accepted.includes(studentText)) correct++;
    }
    return {
      score: Math.round((correct / blanks.length) * max * 100) / 100,
      isCorrect: correct === blanks.length,
      feedback: `${correct}/${blanks.length} espacios correctos`,
      needsManualGrading: false,
    };
  }

  private similarity(a: string, b: string): number {
    if (a === b) return 1.0;
    if (a.length === 0 || b.length === 0) return 0.0;
    const matrix: number[][] = [];
    for (let i = 0; i <= a.length; i++) matrix[i] = [i];
    for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost,
        );
      }
    }
    return 1 - matrix[a.length][b.length] / Math.max(a.length, b.length);
  }
}
