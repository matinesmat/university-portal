# University Course Registration Portal

A professional web-based application designed to streamline and digitalize the university's course registration process. Built with Next.js, Supabase, TypeScript, and TailwindCSS.

## Features

- **Secure Authentication**: Role-based access for students, faculty, and administrators
- **Course Management**: Faculty can create, edit, and manage course offerings
- **Smart Enrollment**: Automatic prerequisite checking and enrollment limit enforcement
- **Real-time Updates**: Live course availability and seat counts
- **Timetable Generation**: Automatic timetable creation and conflict detection
- **Email Notifications**: Registration confirmations and important updates
- **Admin Dashboard**: Comprehensive system monitoring and reporting

## Tech Stack

- **Frontend**: Next.js 14, React, TailwindCSS, TypeScript
- **Backend**: Supabase (PostgreSQL + Authentication)
- **Deployment**: Vercel (recommended)

## Getting Started

### Prerequisites

- Node.js 18+ and npm/yarn
- Supabase account and project
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd university-portal
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Set up Supabase**
   - Create a new project at [supabase.com](https://supabase.com)
   - Go to SQL Editor and run `database/schema.sql`
   - Run `database/seed.sql` to populate initial data
   - Note your project URL and anon key

4. **Configure environment variables**
   - Copy `.env.local.example` to `.env.local`
   - Fill in your Supabase credentials:
     ```
     NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
     NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
     ```

5. **Run the development server**
   ```bash
   npm run dev
   # or
   yarn dev
   ```

6. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Database Setup

The database schema includes:

- **9 Faculties**: All major university faculties
- **Multiple Departments**: Organized under each faculty
- **User Management**: Students, faculty, and admin profiles
- **Course System**: Courses with prerequisites and enrollment limits
- **Enrollment Tracking**: Status management and grade recording
- **Timetable**: Class schedules and room assignments
- **Notifications**: System notifications and email tracking
- **Audit Logs**: Complete activity tracking

See `database/README.md` for detailed database documentation.

## Project Structure

```
university-portal/
├── app/                    # Next.js app directory
│   ├── auth/              # Authentication pages
│   ├── dashboard/         # User dashboards
│   └── layout.tsx         # Root layout
├── components/            # React components
├── lib/                   # Utilities and helpers
│   └── supabase/         # Supabase client configuration
├── database/              # Database schema and migrations
│   ├── schema.sql        # Main database schema
│   └── seed.sql          # Initial data
└── public/               # Static assets
```

## Account Creation

The system supports easy account creation for:

- **Students**: Sign up with student ID, select faculty/department, set academic level
- **Faculty**: Register with employee ID and department assignment
- **Administrators**: Created by existing admins

## Development

### Type Checking
```bash
npm run type-check
```

### Linting
```bash
npm run lint
```

### Building for Production
```bash
npm run build
```

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Import project in Vercel
3. Add environment variables
4. Deploy

The application will automatically deploy on every push to main.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For issues and questions, please open an issue on GitHub.

