<a id="readme-top"></a>

<!-- SHIELDS -->

[![Node.js][Node.js]][Node-url]
[![Express.js][Express.js]][Express-url]
[![TypeScript][TypeScript]][TypeScript-url]
[![PostgreSQL][PostgreSQL]][PostgreSQL-url]
[![Prisma][Prisma]][Prisma-url]

<!-- PROJECT LOGO -->
<br />
<div align="center">

<h3 align="center">Afterwards Backend API</h3>

  <p align="center">
    A secure, scalable REST API for managing ephemeral photo albums
    <br />
    <a href="#about-the-project"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="#getting-started">Get Started</a>
    &middot;
    <a href="#api-endpoints">API Endpoints</a>
    &middot;
    <a href="#contributing">Report Issues</a>
  </p>
</div>

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
        <li><a href="#key-features">Key Features</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
        <li><a href="#environment-variables">Environment Variables</a></li>
      </ul>
    </li>
    <li><a href="#api-endpoints">API Endpoints</a></li>
    <li><a href="#database-schema">Database Schema</a></li>
    <li><a href="#architecture">Architecture</a></li>
    <li><a href="#deployment">Deployment</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
  </ol>
</details>

<!-- ABOUT THE PROJECT -->

## About The Project

Afterwards is a modern photo album management system that allows users to create temporary, shareable albums for collaborative photo collection. Whether you're organizing a wedding, birthday party, or group event, Afterwards provides a simple, secure way to gather memories from multiple participants.

The backend API handles user authentication, album management, photo uploads, and automatic cleanup of expired albums.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Key Features

- **User Authentication**: Secure JWT-based authentication with token refresh capabilities
- **Album Management**: Create, edit, and share ephemeral albums with automatic expiration
- **Guest Access**: Share albums with guest participants using secure guest tokens
- **Photo Management**: Upload, organize, and archive photos to shared albums
- **Cloud Storage**: Integrated Cloudinary support for reliable image hosting
- **Rate Limiting**: Built-in API rate limiting to prevent abuse
- **Automatic Cleanup**: Scheduled jobs that clean up expired albums and photos
- **PostgreSQL Database**: Robust, ACID-compliant data persistence with Prisma ORM
- **CORS Support**: Flexible cross-origin configuration for frontend integration
- **Production Ready**: Optimized for deployment on Render, Heroku, and similar platforms

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

- [![Node.js][Node.js]][Node-url]
- [![Express.js][Express.js]][Express-url]
- [![TypeScript][TypeScript]][TypeScript-url]
- [![PostgreSQL][PostgreSQL]][PostgreSQL-url]
- [![Prisma][Prisma]][Prisma-url]
- [![JWT][JWT]][JWT-url]
- [![Cloudinary][Cloudinary]][Cloudinary-url]

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- GETTING STARTED -->

## Getting Started

### Prerequisites

- Node.js 18+ and npm/yarn installed
- PostgreSQL 12+ (local or remote database)
- Cloudinary account for image hosting
- Git for version control

### Installation

1. Clone the repository:

   ```sh
   git clone https://github.com/username/afterwards.git
   cd afterwards/Backend
   ```

2. Install dependencies:

   ```sh
   npm install
   ```

3. Set up your environment variables (see [Environment Variables](#environment-variables) section):

   ```sh
   cp .env.example .env
   ```

4. Configure your PostgreSQL database connection in `.env`

5. Run Prisma migrations:

   ```sh
   npx prisma migrate deploy
   ```

6. Start the development server:
   ```sh
   npm run dev
   ```

The API will be available at `http://localhost:5000`

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Environment Variables

Create a `.env` file in the Backend directory with the following variables:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/afterwards

# Server
PORT=5000
NODE_ENV=development

# JWT
JWT_SECRET=your-secret-key-here
JWT_EXPIRY=7d

# CORS
FRONTEND_URL=http://localhost:5173
FRONTEND_URLS=http://localhost:5173,https://yourdomain.com

# Cloudinary
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Guest Token
GUEST_TOKEN_SECRET=your-guest-token-secret

# Cleanup Job (cron format)
CLEANUP_SCHEDULE=0 2 * * *
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- API ENDPOINTS -->

## API Endpoints

### Authentication Routes (`/auth`)

| Method | Endpoint        | Description                         | Auth Required |
| ------ | --------------- | ----------------------------------- | ------------- |
| POST   | `/auth/signup`  | Register a new user                 | No            |
| POST   | `/auth/login`   | Authenticate user and receive token | No            |
| POST   | `/auth/logout`  | Clear authentication token          | Yes           |
| POST   | `/auth/refresh` | Refresh JWT token                   | No            |

### Album Routes (`/albums`)

| Method | Endpoint                   | Description                           | Auth Required |
| ------ | -------------------------- | ------------------------------------- | ------------- |
| GET    | `/albums`                  | Get all albums for authenticated user | Yes           |
| GET    | `/albums/:id`              | Get specific album details            | Yes/Guest     |
| POST   | `/albums`                  | Create a new album                    | Yes           |
| PUT    | `/albums/:id`              | Update album details                  | Yes (Owner)   |
| DELETE | `/albums/:id`              | Delete an album                       | Yes (Owner)   |
| POST   | `/albums/:id/participants` | Add participant to album              | Yes (Owner)   |
| GET    | `/albums/:id/participants` | List album participants               | Yes (Owner)   |

### Photo Routes (`/photos`)

| Method | Endpoint           | Description             | Auth Required        |
| ------ | ------------------ | ----------------------- | -------------------- |
| POST   | `/photos/upload`   | Upload photo to album   | Yes/Guest            |
| GET    | `/photos/:albumId` | Get all photos in album | Yes/Guest            |
| DELETE | `/photos/:id`      | Delete a photo          | Yes (Uploader/Owner) |

### Download Routes (`/download`)

| Method | Endpoint            | Description           | Auth Required |
| ------ | ------------------- | --------------------- | ------------- |
| POST   | `/download/archive` | Download album as ZIP | Yes/Guest     |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- DATABASE SCHEMA -->

## Database Schema

### User Model

Represents registered users with authentication credentials.

- `id`: Unique identifier (CUID)
- `email`: Unique email address
- `displayName`: User's display name (optional)
- `password`: Bcrypt-hashed password
- `createdAt`: Account creation timestamp

### Album Model

Represents a photo album with auto-expiry feature.

- `id`: Unique identifier (CUID)
- `name`: Album name (optional)
- `createdAt`: Album creation timestamp
- `expiresAt`: Automatic expiration date
- `userId`: Reference to album owner
- `participants`: Array of participants (registered/guest)
- `photos`: Array of photos in album

### Participant Model

Represents both registered and guest participants in an album.

- `id`: Auto-increment identifier
- `albumId`: Reference to album
- `userId`: Reference to registered user (nullable for guests)
- `displayName`: Participant's display name
- `joinedAt`: Join timestamp

### Photo Model

Represents individual photos within an album.

- `id`: Unique identifier (CUID)
- `albumId`: Reference to album
- `filename`: Original filename
- `filePath`: Cloudinary storage path
- `uploadedBy`: Uploader's identifier
- `uploadedAt`: Upload timestamp

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ARCHITECTURE -->

## Architecture

### Project Structure

```
Backend/
├── src/
│   ├── server.ts              # Express app initialization
│   ├── db.ts                  # Prisma client setup
│   ├── config/
│   │   └── cloudinary.ts      # Cloudinary configuration
│   ├── middleware/
│   │   ├── auth.ts            # JWT authentication middleware
│   │   └── rateLimiter.ts     # API rate limiting
│   ├── routes/
│   │   ├── auth.ts            # Authentication endpoints
│   │   ├── albums.ts          # Album management endpoints
│   │   ├── photos.ts          # Photo management endpoints
│   │   └── download.ts        # Photo download/archive endpoints
│   ├── jobs/
│   │   └── cleanup.ts         # Scheduled cleanup tasks
│   └── utils/
│       └── guestToken.ts      # Guest token utilities
├── prisma/
│   ├── schema.prisma          # Database schema definition
│   └── migrations/            # Database migrations
├── package.json
├── tsconfig.json
├── .env.example               # Environment variables template
└── README.md
```

### Authentication Flow

1. User signs up or logs in with credentials
2. Server validates and returns JWT token
3. Client stores token in secure HTTP-only cookies
4. Client includes token in Authorization header for protected routes
5. Middleware verifies token and grants/denies access
6. Token can be refreshed before expiration

### Database Relationships

```
User (1) ----< (Many) Album
Album (1) ----< (Many) Participant
Album (1) ----< (Many) Photo

Participant can reference User (nullable for guests)
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- DEPLOYMENT -->

## Deployment

### Prerequisites for Deployment

- PostgreSQL database in production (AWS RDS, Railway, etc.)
- Cloudinary account configured
- Environment variables set in hosting platform

### Deployment on Render

1. Connect your GitHub repository to Render
2. Create a new Web Service
3. Set the build command: `npm install && npm run build`
4. Set the start command: `npm start`
5. Add environment variables in Render dashboard
6. Deploy with database migrations: Configure post-deploy command to run `npx prisma migrate deploy`

### Deployment on Heroku (Legacy)

1. Create a Heroku app: `heroku create your-app-name`
2. Add PostgreSQL addon: `heroku addons:create heroku-postgresql:standard-0`
3. Set environment variables: `heroku config:set KEY=value`
4. Deploy: `git push heroku main`
5. Run migrations: `heroku run npx prisma migrate deploy`

### Database Backups

Ensure regular backups of your PostgreSQL database, especially before migration deployments.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- DEVELOPMENT SCRIPTS -->

## Development Scripts

```sh
# Development server with auto-reload
npm run dev

# Build TypeScript to JavaScript
npm run build

# Start production server
npm start

# Run database migrations
npx prisma migrate dev

# Generate Prisma client after schema changes
npx prisma generate

# View database GUI
npx prisma studio

# Reset database (development only!)
npx prisma migrate reset
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTRIBUTING -->

## Contributing

Contributions are welcome! Here's how to get started:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/AmazingFeature`
3. Follow the existing code style (TypeScript, Express conventions)
4. Commit your changes: `git commit -m 'Add some AmazingFeature'`
5. Push to the branch: `git push origin feature/AmazingFeature`
6. Open a Pull Request

### Development Guidelines

- Use TypeScript for all new code
- Add type definitions for new functions/models
- Follow Express.js best practices
- Ensure database migrations are included for schema changes
- Test API endpoints before submitting PR
- Keep API responses consistent with existing patterns

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- LICENSE -->

## License

This project is licensed under the ISC License. See the `LICENSE` file for details.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTACT -->

## Contact

For issues, questions, or suggestions:

- Open an issue on GitHub
- Create a discussion for feature requests

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ACKNOWLEDGMENTS -->

## Acknowledgments

- Express.js community for excellent documentation
- Prisma for intuitive database ORM
- Cloudinary for reliable image hosting
- All contributors and users

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->

[Node.js]: https://img.shields.io/badge/Node.js-20232A?style=for-the-badge&logo=node.js&logoColor=green
[Node-url]: https://nodejs.org/
[Express.js]: https://img.shields.io/badge/Express.js-404D59?style=for-the-badge&logo=express&logoColor=white
[Express-url]: https://expressjs.com/
[TypeScript]: https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org/
[PostgreSQL]: https://img.shields.io/badge/PostgreSQL-336791?style=for-the-badge&logo=postgresql&logoColor=white
[PostgreSQL-url]: https://www.postgresql.org/
[Prisma]: https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white
[Prisma-url]: https://www.prisma.io/
[JWT]: https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white
[JWT-url]: https://jwt.io/
[Cloudinary]: https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white
[Cloudinary-url]: https://cloudinary.com/
