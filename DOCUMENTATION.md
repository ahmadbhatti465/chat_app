# Technical Documentation — Real-Time Microservices Chat Application

A comprehensive reference for the system architecture, microservice responsibilities, data models, inter-service communication contracts, WebSocket event system, and deployment strategy.

> For setup instructions and a project overview, see [README.md](./README.md).

---

## Table of Contents

1. [System Architecture](#1-system-architecture)
2. [Microservices Breakdown](#2-microservices-breakdown)
3. [Frontend Architecture](#3-frontend-architecture)
4. [Inter-Service Communication](#4-inter-service-communication)
5. [WebSocket Event Reference](#5-websocket-event-reference)
6. [Data Models](#6-data-models)
7. [Caching Strategy — Redis](#7-caching-strategy--redis)
8. [Deployment & Scalability](#8-deployment--scalability)

---

## 1. System Architecture

The application follows a **domain-driven microservices architecture**. Each service owns its domain completely — its own Express server, its own MongoDB database, and its own dependency set. Services never share a database or call each other's REST APIs directly; all cross-service communication flows through RabbitMQ.

```
┌──────────────────────────────────────────────────────────────┐
│                  Next.js Client (Browser)                    │
│         REST (Axios)           WebSocket (Socket.io)         │
└──────────┬─────────────────────────────┬─────────────────────┘
           │ HTTP                        │ WS
┌──────────▼──────────────┐  ┌──────────▼──────────────────────┐
│     User Service        │  │         Chat Service            │
│     port: 3001          │  │         port: 3002              │
│                         │  │                                 │
│  · JWT auth             │  │  · WebSocket room management    │
│  · User profiles        │  │  · Message persistence          │
│  · Redis cache          │  │  · Media uploads (Cloudinary)   │
│  · MongoDB: users DB    │  │  · MongoDB: messages DB         │
└──────────┬──────────────┘  └─────────────────────────────────┘
           │
           │  Publish → USER_REGISTERED
           ▼
   ┌───────────────────────┐
   │    RabbitMQ Broker    │
   └──────────┬────────────┘
              │  Consume
   ┌──────────▼────────────────┐
   │       Mail Service        │
   │       port: 3003          │
   │                           │
   │  · Queue consumer         │
   │  · Transactional emails   │
   │  · SMTP via Nodemailer    │
   └───────────────────────────┘
```

### Design Principles

- **Database per service:** Each microservice has its own MongoDB database. No service reads directly from another service's database.
- **Async-first:** Cross-service side effects (e.g., sending a welcome email on registration) are handled via RabbitMQ events, never via synchronous HTTP calls between services.
- **Stateless services:** All services are stateless — session data is stored in Redis, not in process memory, allowing horizontal scaling.

---

## 2. Microservices Breakdown

### 2.1 User Service (`backend/user`) — port 3001

Owns all identity and session management.

**Responsibilities:**
- User registration and login
- JWT token generation and validation
- User profile reads and updates
- Caching active sessions and user profiles in Redis
- Publishing domain events to RabbitMQ on state changes

**Key flows:**
- On successful registration → publishes `USER_REGISTERED` to RabbitMQ → returns `201` immediately
- On login → generates JWT → caches user data in Redis → returns token
- On profile fetch → checks Redis first; falls back to MongoDB on cache miss

### 2.2 Chat Service (`backend/chat`) — port 3002

The real-time engine of the application.

**Responsibilities:**
- Managing Socket.io connections and room memberships
- Persisting messages and conversation records to MongoDB
- Handling media uploads via Multer → Cloudinary
- Verifying JWT tokens on WebSocket connections (uses the same `JWT_SECRET` as User Service)

**Key flows:**
- Client connects via Socket.io → server verifies JWT from handshake auth → joins socket to a `user:<userId>` room
- Client emits `send_message` → server saves to MongoDB → emits `receive_message` to recipient's room
- Client uploads media → Multer parses multipart data → streams to Cloudinary → stores CDN URL in the Message document

### 2.3 Mail Service (`backend/mail`) — port 3003

A background worker — it has no inbound HTTP routes used by the client.

**Responsibilities:**
- Listening persistently to RabbitMQ queues
- Formatting and sending transactional emails via Nodemailer
- Handling `USER_REGISTERED` events with welcome emails

**Why it's decoupled:** Email sending can be slow (SMTP latency, provider delays). By handling it in a separate consumer, the User Service is never blocked waiting for email delivery. If the Mail Service is temporarily down, RabbitMQ retains the messages in the queue — no events are lost.

---

## 3. Frontend Architecture

The frontend is a **Next.js App Router** application written in TypeScript.

### Rendering Strategy

- **Server Components (default):** Used for page shells, layout, and any data that can be fetched server-side (e.g., initial conversation list).
- **Client Components (`"use client"`):** Used for the chat interface, Socket.io event listeners, and any component that reads from React Context.

### Socket.io Singleton

The Socket.io connection is maintained as a singleton to prevent duplicate connections across re-renders:

```ts
// lib/socket.ts
import { io, Socket } from "socket.io-client";

let socket: Socket;

export const getSocket = (): Socket => {
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_CHAT_SERVICE_URL!, {
      auth: { token: getAuthToken() }, // JWT from localStorage or cookie
      transports: ["websocket"],
    });
  }
  return socket;
};
```

### State Management

Global state is managed with **React Context**:

- `AuthContext` — stores the authenticated user object and exposes login/logout actions
- `ChatContext` — stores the active conversation, message list, and online presence data

---

## 4. Inter-Service Communication

### Synchronous — REST

The client communicates with the User Service and Chat Service via standard RESTful HTTP endpoints using Axios. All protected endpoints require a `Bearer <token>` Authorization header.

### Asynchronous — RabbitMQ Event Contracts

Services communicate with each other exclusively via RabbitMQ. The following events are currently published:

#### `USER_REGISTERED`

Published by: **User Service**
Consumed by: **Mail Service**

```json
{
  "event": "USER_REGISTERED",
  "payload": {
    "userId": "64f1a2b3c4d5e6f7a8b9c0d1",
    "email": "user@example.com",
    "username": "johndoe"
  }
}
```

**Flow:**

```
1. Client POST /register → User Service
2. User Service saves user to MongoDB
3. User Service publishes USER_REGISTERED to RabbitMQ exchange
4. User Service returns 201 Created to client immediately
5. Mail Service consumes USER_REGISTERED from its queue
6. Mail Service sends welcome email via SMTP
```

This pattern ensures the registration endpoint remains fast regardless of email delivery speed or Mail Service availability.

---

## 5. WebSocket Event Reference

All Socket.io events are handled in `backend/chat/socket/`.

### Client → Server Events

| Event | Payload | Description |
|---|---|---|
| `send_message` | `{ conversationId, senderId, content, mediaUrl? }` | Send a text or media message |
| `typing_start` | `{ conversationId, userId }` | Notify recipient that the user is typing |
| `typing_end` | `{ conversationId, userId }` | Notify recipient that typing has stopped |
| `mark_read` | `{ conversationId, userId }` | Mark all messages in a conversation as read |

### Server → Client Events

| Event | Payload | Description |
|---|---|---|
| `receive_message` | `{ message: MessageDocument }` | Deliver a new message to the recipient |
| `user_typing` | `{ conversationId, userId }` | Broadcast typing indicator to conversation participants |
| `user_stopped_typing` | `{ conversationId, userId }` | Clear typing indicator |
| `message_read` | `{ conversationId, readBy }` | Notify sender that their message was read |
| `user_online` | `{ userId }` | Notify contacts when a user comes online |
| `user_offline` | `{ userId, lastSeen }` | Notify contacts when a user disconnects |

### Connection & Authentication

The client must pass a valid JWT in the Socket.io handshake `auth` object:

```ts
// Client
const socket = io(CHAT_SERVICE_URL, {
  auth: { token: "Bearer eyJhbGc..." },
});

// Server (socket/index.ts)
io.use((socket, next) => {
  const token = socket.handshake.auth.token?.replace("Bearer ", "");
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!);
    socket.data.user = decoded;
    next();
  } catch {
    next(new Error("Authentication error"));
  }
});
```

---

## 6. Data Models

All schemas are defined using **Mongoose** with TypeScript interfaces.

### User (`backend/user`)

```ts
import { Schema, model, Document } from "mongoose";

export interface IUser extends Document {
  username: string;
  email: string;
  passwordHash: string;
  avatarUrl?: string;
  isOnline: boolean;
  lastSeen: Date;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    username:     { type: String, required: true, unique: true, trim: true },
    email:        { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    avatarUrl:    { type: String },
    isOnline:     { type: Boolean, default: false },
    lastSeen:     { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const User = model<IUser>("User", UserSchema);
```

### Conversation (`backend/chat`)

```ts
export interface IConversation extends Document {
  participants: Types.ObjectId[];
  lastMessage?: Types.ObjectId;
  updatedAt: Date;
}

const ConversationSchema = new Schema<IConversation>(
  {
    participants: [{ type: Schema.Types.ObjectId, ref: "User", required: true }],
    lastMessage:  { type: Schema.Types.ObjectId, ref: "Message" },
  },
  { timestamps: true }
);
```

### Message (`backend/chat`)

```ts
export interface IMessage extends Document {
  conversationId: Types.ObjectId;
  senderId: Types.ObjectId;
  content?: string;
  mediaUrl?: string;
  readBy: Types.ObjectId[];
  createdAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    senderId:       { type: Schema.Types.ObjectId, ref: "User", required: true },
    content:        { type: String },
    mediaUrl:       { type: String },
    readBy:         [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);
```

---

## 7. Caching Strategy — Redis

The User Service uses Redis to reduce database load on high-frequency reads.

### What Is Cached

| Key Pattern | Value | TTL | Description |
|---|---|---|---|
| `user:<userId>` | Serialised user object (JSON) | 1 hour | Profile data fetched on every chat render |
| `session:<userId>` | JWT token string | Match JWT expiry | Active session lookup |

### Cache-Aside Pattern

```
Request: GET /user/:id
          │
          ▼
    Check Redis (user:<id>)
          │
    ┌─────┴──────┐
  HIT           MISS
    │             │
    │             ▼
    │       Query MongoDB
    │             │
    │             ▼
    │       Store in Redis (TTL: 1hr)
    │             │
    └──────┬──────┘
           │
           ▼
     Return user data
```

Cache entries are invalidated explicitly when a user updates their profile.

---

## 8. Deployment & Scalability

### Docker Compose (Development)

Each service should be containerised independently. A minimal `docker-compose.yml` for local orchestration:

```yaml
version: "3.9"

services:
  mongodb:
    image: mongo:7
    ports: ["27017:27017"]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  rabbitmq:
    image: rabbitmq:3-management
    ports:
      - "5672:5672"
      - "15672:15672"   # Management UI

  user-service:
    build: ./backend/user
    ports: ["3001:3001"]
    env_file: ./backend/user/.env
    depends_on: [mongodb, redis, rabbitmq]

  chat-service:
    build: ./backend/chat
    ports: ["3002:3002"]
    env_file: ./backend/chat/.env
    depends_on: [mongodb]

  mail-service:
    build: ./backend/mail
    ports: ["3003:3003"]
    env_file: ./backend/mail/.env
    depends_on: [rabbitmq]

  frontend:
    build: ./frontend
    ports: ["3000:3000"]
    depends_on: [user-service, chat-service]
```

### Horizontal Scaling — Chat Service

The Chat Service can be scaled to multiple instances, but Socket.io requires that messages from one instance reach sockets connected to other instances. This is solved with the **Socket.io Redis Adapter**:

```ts
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient } from "redis";

const pubClient = createClient({ url: process.env.REDIS_URL });
const subClient = pubClient.duplicate();

await Promise.all([pubClient.connect(), subClient.connect()]);

io.adapter(createAdapter(pubClient, subClient));
```

With this adapter, emitting to a room from any Chat Service instance correctly broadcasts to all sockets connected to that room — regardless of which instance they are connected to.

### Production Checklist

- [ ] Use separate MongoDB databases per service (not just separate collections)
- [ ] Set `JWT_SECRET` to a cryptographically random string (min. 32 characters) — identical across User and Chat services
- [ ] Enable RabbitMQ message persistence (`durable: true` queues) to survive broker restarts
- [ ] Add Redis Adapter to the Chat Service before scaling beyond one instance
- [ ] Store Cloudinary credentials as environment secrets, never in source code
- [ ] Configure HTTPS / WSS in production — Socket.io requires `transports: ["websocket"]` with a valid TLS certificate

---

*Documentation maintained by the core development team. Last updated April 2026.*