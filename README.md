<div align="center">

# 💬 Real-Time Microservices Chat Application

**A scalable, event-driven chat platform built with a modern microservices architecture.**

[![Next.js](https://img.shields.io/badge/Next.js-15.x-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express.js-5.x-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.x-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Socket.io](https://img.shields.io/badge/Socket.io-4.x-010101?style=for-the-badge&logo=socket.io&logoColor=white)](https://socket.io/)
[![RabbitMQ](https://img.shields.io/badge/RabbitMQ-3.x-FF6600?style=for-the-badge&logo=rabbitmq&logoColor=white)](https://www.rabbitmq.com/)
[![Redis](https://img.shields.io/badge/Redis-7.x-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue?style=for-the-badge)](LICENSE)

[Overview](#-overview) • [Features](#-features) • [Tech Stack](#️-tech-stack) • [Architecture](#️-architecture) • [Getting Started](#-getting-started) • [Environment Variables](#-environment-variables) • [Project Structure](#-project-structure) • [Documentation](#-documentation) • [Contributing](#-contributing)

</div>

---

## 📖 Overview

A highly scalable, real-time chat application built with a **microservices architecture**. The backend is split into three independent services — **User**, **Chat**, and **Mail** — each owning its own database and communicating asynchronously via **RabbitMQ**. The frontend is a **Next.js** application that connects to the Chat Service over persistent WebSocket connections for instant message delivery.

---

## ✨ Features

| Feature | Description |
|---|---|
| ⚡ **Real-Time Messaging** | Instant message delivery via WebSockets (Socket.io) |
| 🏗️ **Microservices Architecture** | Decoupled User, Chat, and Mail services for independent scaling |
| 📨 **Event-Driven Communication** | Asynchronous inter-service messaging via RabbitMQ |
| 🚀 **Advanced Caching** | Redis-backed session and user data caching in the User Service |
| 🖼️ **Media Sharing** | Image and file uploads handled by Cloudinary via the Chat Service |
| ✉️ **Transactional Emails** | Welcome emails and notifications dispatched asynchronously by the Mail Service |
| 🔐 **Secure Authentication** | JWT-based auth with Redis session management |
| 📱 **Responsive UI** | Built with Next.js, Tailwind CSS, and Lucide React |

---

## 🛠️ Tech Stack

### Frontend

| Technology | Purpose |
|---|---|
| [Next.js](https://nextjs.org/) (App Router) | Framework — SSR, routing, layouts |
| [TypeScript](https://www.typescriptlang.org/) | Static typing throughout |
| [Tailwind CSS](https://tailwindcss.com/) | Utility-first styling |
| [Socket.io Client](https://socket.io/) | Persistent WebSocket connection |
| [Axios](https://axios-http.com/) | HTTP API communication |
| [Lucide React](https://lucide.dev/) | Icon library |
| [React Hot Toast](https://react-hot-toast.com/) | Toast notifications |

### Backend Microservices

| Service | Technologies |
|---|---|
| **User Service** | Express, Mongoose, JWT, Redis, RabbitMQ (amqplib) |
| **Chat Service** | Express, Mongoose, Socket.io, Cloudinary, Multer |
| **Mail Service** | Express, Nodemailer, RabbitMQ (amqplib) |

---

## 🏛️ Architecture

The backend is composed of three independent microservices, each with its own MongoDB database. Services communicate asynchronously through RabbitMQ. The frontend connects directly to the Chat Service via WebSocket for real-time messaging.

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
│  · JWT auth             │  │  · WebSocket rooms              │
│  · User profiles        │  │  · Message persistence          │
│  · Redis session cache  │  │  · Media uploads (Cloudinary)   │
│  · MongoDB (users DB)   │  │  · MongoDB (messages DB)        │
└──────────┬──────────────┘  └─────────────────────────────────┘
           │
           │  Publish: USER_REGISTERED
           ▼
   ┌───────────────────┐
   │   RabbitMQ Broker │
   └────────┬──────────┘
            │  Consume
   ┌────────▼──────────────────┐
   │      Mail Service         │
   │      port: 3003           │
   │                           │
   │  · Queue consumer         │
   │  · Welcome emails         │
   │  · SMTP via Nodemailer    │
   └───────────────────────────┘
```

For full architectural diagrams, WebSocket event reference, and RabbitMQ event contracts, see [DOCUMENTATION.md](./DOCUMENTATION.md).

---

## 🚀 Getting Started

### Prerequisites

Ensure the following services are installed and running before starting:

| Requirement | Version | Hosted Alternative |
|---|---|---|
| [Node.js](https://nodejs.org/) | v18+ | — |
| [MongoDB](https://www.mongodb.com/) | v7+ | [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) |
| [Redis](https://redis.io/) | v7+ | [Upstash](https://upstash.com) |
| [RabbitMQ](https://www.rabbitmq.com/) | v3+ | [CloudAMQP](https://www.cloudamqp.com) |
| [Cloudinary Account](https://cloudinary.com/) | — | Free tier sufficient |

### Installation

#### 1. Clone the repository

```bash
git clone https://github.com/your-username/chat-app.git
cd chat-app
```

#### 2. Start the Frontend

```bash
cd frontend
npm install
# Configure frontend/.env (see Environment Variables below)
npm run dev
```

#### 3. Start the Backend Services

Open three separate terminal instances — one per service.

**User Service**
```bash
cd backend/user
npm install
# Configure backend/user/.env
npm run dev
```

**Chat Service**
```bash
cd backend/chat
npm install
# Configure backend/chat/.env
npm run dev
```

**Mail Service**
```bash
cd backend/mail
npm install
# Configure backend/mail/.env
npm run dev
```

> **Note:** RabbitMQ must be running before starting the User Service and Mail Service. All other services can start in any order.

---

## 🔒 Environment Variables

Create a `.env` file inside each directory listed below. **Never commit `.env` files** — ensure they are listed in `.gitignore`.

### `frontend/.env`

```env
NEXT_PUBLIC_USER_SERVICE_URL=http://localhost:3001
NEXT_PUBLIC_CHAT_SERVICE_URL=http://localhost:3002
```

### `backend/user/.env`

```env
# Server
PORT=3001

# Database
MONGO_URI=mongodb://localhost:27017/chat_users

# Cache
REDIS_URL=redis://localhost:6379

# Auth
JWT_SECRET=your_super_secret_jwt_key

# Message Broker
RABBITMQ_URL=amqp://localhost
```

### `backend/chat/.env`

```env
# Server
PORT=3002

# Database
MONGO_URI=mongodb://localhost:27017/chat_messages

# Auth — must match User Service JWT_SECRET
JWT_SECRET=your_super_secret_jwt_key

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

### `backend/mail/.env`

```env
# Server
PORT=3003

# Message Broker
RABBITMQ_URL=amqp://localhost

# SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
```

> ⚠️ `JWT_SECRET` must be **identical** in both the User Service and Chat Service. The Chat Service validates tokens issued by the User Service.

---

## 📁 Project Structure

```
chat-app/
├── frontend/                    # Next.js client application
│   ├── app/                     # App Router — pages and layouts
│   ├── components/              # Reusable UI components
│   ├── context/                 # Auth and active chat context providers
│   └── lib/                     # Axios instances, Socket.io singleton
│
├── backend/
│   ├── user/                    # User Service
│   │   ├── controllers/         # Auth and profile handlers
│   │   ├── middleware/          # JWT verification middleware
│   │   ├── models/              # Mongoose User schema
│   │   ├── routes/              # Express route definitions
│   │   └── services/            # Redis and RabbitMQ integrations
│   │
│   ├── chat/                    # Chat Service
│   │   ├── controllers/         # Message and conversation handlers
│   │   ├── models/              # Mongoose Message and Conversation schemas
│   │   ├── routes/              # Express route definitions
│   │   └── socket/              # Socket.io event handlers and room logic
│   │
│   └── mail/                    # Mail Service
│       ├── consumers/           # RabbitMQ queue listeners
│       └── templates/           # Email HTML templates
│
└── README.md
```

---

## 📚 Documentation

For an in-depth reference covering Mongoose schemas, Socket.io event contracts, RabbitMQ message formats, Redis caching strategy, and Docker deployment with horizontal scaling guidance, see [DOCUMENTATION.md](./DOCUMENTATION.md).

---

## 🤝 Contributing

Contributions are welcome. Please follow the steps below:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature-name`
3. Commit your changes: `git commit -m "feat: describe your change"`
4. Push to your fork: `git push origin feature/your-feature-name`
5. Open a Pull Request against `main`

Please open an [issue](../../issues) first to discuss significant changes before starting implementation.

---

## 📄 License

Distributed under the [ISC License](LICENSE).

---

<div align="center">
  <sub>Built with Next.js, Socket.io, RabbitMQ, and Redis.</sub>
</div>