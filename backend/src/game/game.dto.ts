import { IsIn, IsInt, Min } from 'class-validator';
import type { AnswerPayload, ChoiceId } from './protocol.js';

const CHOICE_IDS: readonly ChoiceId[] = ['a', 'b', 'c', 'd'];

// answer:submit
export class AnswerDto implements AnswerPayload {
  @IsInt()
  @Min(0)
  questionIndex!: number;

  @IsIn(CHOICE_IDS)
  choiceId!: ChoiceId;
}
