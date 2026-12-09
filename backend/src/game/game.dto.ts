import { IsIn, IsInt, Min } from 'class-validator';
import {
  POWERS,
  type AnswerPayload,
  type ChoiceId,
  type PowerKind,
  type UsePowerPayload,
} from './protocol.js';

const CHOICE_IDS: readonly ChoiceId[] = ['a', 'b', 'c', 'd'];

// answer:submit
export class AnswerDto implements AnswerPayload {
  @IsInt()
  @Min(0)
  questionIndex!: number;

  @IsIn(CHOICE_IDS)
  choiceId!: ChoiceId;
}

// power:use
export class UsePowerDto implements UsePowerPayload {
  @IsInt()
  @Min(0)
  questionIndex!: number;

  @IsIn(POWERS)
  power!: PowerKind;
}
