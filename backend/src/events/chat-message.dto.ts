import { IsString, Length } from 'class-validator';

export class ChatMessageDto {
  @IsString() @Length(1, 500) content: string; // non vide, ≤ 500 (le front met maxLength=500)
}
