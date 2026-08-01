import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { WsJwtGuard } from '../common/guards/ws-jwt.guard';
import { Notification } from '../notifications/notification.entity';

@WebSocketGateway({
  namespace: '/notifications',
  cors: { origin: '*' },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationsGateway.name);
  private readonly wsJwtGuard: WsJwtGuard;

  @WebSocketServer()
  server!: Server;

  constructor(
    jwtService: JwtService,
    configService: ConfigService,
  ) {
    this.wsJwtGuard = new WsJwtGuard(jwtService, configService);
  }

  handleConnection(client: Socket): void {
    try {
      const payload = this.wsJwtGuard.validateClient(client);
      client.data.user = payload;
      const room = this.userRoom(payload.sub);
      void client.join(room);
      this.logger.log(`Client ${client.id} joined ${room}`);
    } catch (error) {
      this.logger.warn(
        `Disconnecting unauthenticated client ${client.id}: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  /**
   * Single emit seam for per-user delivery.
   * When scaling to multiple instances, add the Socket.IO Redis adapter;
   * this method stays the only call site that needs to keep working.
   */
  emitToUser(userId: string, notification: Notification): void {
    this.server.to(this.userRoom(userId)).emit('notification', notification);
  }

  private userRoom(userId: string): string {
    return `user:${userId}`;
  }
}
