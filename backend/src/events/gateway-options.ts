// Options communes à toutes les gateways socket.io (EventsGateway, GameGateway).
// Elles partagent le même serveur socket.io (namespace par défaut) : Nest le
// crée avec les options de la première gateway initialisée, donc toutes
// doivent déclarer les mêmes.

import { ValidationPipe } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { MAX_MESSAGE_BYTES } from './socket-auth.js';

export const GATEWAY_OPTIONS = {
  cors: {
    origin: ['https://localhost:8443', 'http://localhost:5173'], // ajouter 'https://adress_du_site.com',
    credentials: true,
  },
  // Au-delà, socket.io coupe la connexion (défaut : 1 Mo).
  maxHttpBufferSize: MAX_MESSAGE_BYTES,
};

/** Validation des payloads ; une erreur revient en BAD_MESSAGE (WsAckExceptionFilter). */
export function createWsValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new WsException(errors),
  });
}

/** Canal socket.io qui regroupe tous les sockets des joueurs d'un salon. */
export const roomChannel = (code: string) => `room:${code}`;
