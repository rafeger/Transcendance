// what is my browser allowed to send for each room message
// npx vitest run src/events/rooms.service.spec.ts ==> for this one
// for: npm test

// @Type (settings de room:create) lit les métadonnées de type : chargé ici
// pour que ce fichier marche seul (tests), pas seulement via main.ts
import 'reflect-metadata';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  DIFFICULTIES,
  MAX_PLAYERS,
  MIN_PLAYERS,
  QUESTION_COUNTS,
  ROOM_MODES,
  type Difficulty,
  type QuestionCount,
  type RoomMode,
  QUESTION_DURATIONS_SEC,
  type QuestionDurationSec,
  type RoomSettings,
} from '../game/protocol.js';

// room:settings
// The 4 fields are required; category / difficulty may be null (= Mix).
// ValidateIf: the checks below a field only run when it is not null, so
// `null` passes, but a missing field (undefined) is still refused.
export class RoomSettingsDto implements RoomSettings {
  @IsIn(QUESTION_COUNTS)
  questionCount!: QuestionCount;

  @ValidateIf((o: RoomSettingsDto) => o.category !== null)
  @IsInt()
  @Min(1)
  category!: number | null;

  @ValidateIf((o: RoomSettingsDto) => o.difficulty !== null)
  @IsIn(DIFFICULTIES)
  difficulty!: Difficulty | null;

  @IsIn(QUESTION_DURATIONS_SEC)
  secondsPerQuestion!: QuestionDurationSec;
}

// room:create
export class CreateRoomDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'The room name can not be empty' })
  @MaxLength(30, { message: 'Room name too long' })
  name!: string;

  @IsInt()
  @Min(MIN_PLAYERS)
  @Max(MAX_PLAYERS)
  maxPlayers!: number;

  @IsBoolean()
  isPublic!: boolean;

  @IsOptional()
  @IsIn(ROOM_MODES)
  mode?: RoomMode;
  // facultatif : réglages choisis dans le formulaire de création, validés
  // comme room:settings (@Type : l'objet reçu devient un RoomSettingsDto,
  // déclaré plus haut : les décorateurs le lisent dès cette ligne)
  @IsOptional()
  @ValidateNested()
  @Type(() => RoomSettingsDto)
  settings?: RoomSettingsDto;
}

// room:join
// check only the struct
// remember upper the code and ROOM_NOT_FOUND if !room.
export class JoinRoomDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  roomCode!: string;
}

// room:ready
export class ReadyDto {
  @IsBoolean()
  ready!: boolean;
}
