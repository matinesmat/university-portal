# Setup Guide - University Course Registration Portal

## Quick Start

Follow these steps to get your project up and running:

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Supabase

1. **Create a Supabase Account**
   - Go to [supabase.com](https://supabase.com)
   - Sign up or log in
   - Create a new project

2. **Get Your Credentials**
   - In your Supabase project dashboard, go to Settings > API
   - Copy your:
     - Project URL
     - Anon/public key

3. **Set Up the Database**
   - Go to SQL Editor in your Supabase dashboard
   - Open `database/schema.sql` from this project
   - Copy and paste the entire contents into the SQL Editor
   - Click "Run" to execute
   - Next, open `database/seed.sql` and run it to populate initial data

4. **Configure Authentication**
   - Go to Authentication > Settings in Supabase
   - Enable "Email" authentication
   - Configure email templates (optional but recommended)

### 3. Configure Environment Variables

1. Create a `.env.local` file in the root directory:

```bash
# Copy the example file
cp .env.local.example .env.local
```

2. Fill in your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### 4. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Database Structure

The database includes:

### Faculties (9 total)
- Faculty of Dentistry
- Faculty of Pharmacy
- Faculty of Educational Sciences
- Faculty of Arts and Sciences
- Faculty of Law
- Faculty of Economics and Administrative Sciences
- Faculty of Architecture and Fine Arts
- Faculty of Engineering
- Faculty of Health Sciences

### Departments
Each faculty has multiple departments. See `database/seed.sql` for the complete list.

## Account Creation

### For Students
1. Click "Create Account" on the homepage
2. Fill in basic information (email, password, name)
3. Select "Student" as your role
4. Choose your faculty and department
5. Enter your student ID, academic level, and semester information
6. Submit and verify your email

### For Faculty
1. Click "Create Account"
2. Fill in basic information
3. Select "Faculty Member" as your role
4. Choose your faculty and department
5. Enter your employee ID
6. Submit and verify your email

### For Administrators
- Admins are typically created by existing admins
- Contact your system administrator for access

## Next Steps

After setup, you can:

1. **Test Account Creation**
   - Create a test student account
   - Create a test faculty account
   - Verify the accounts appear in Supabase

2. **Explore the Database**
   - Check Supabase dashboard > Table Editor
   - Verify faculties and departments are populated
   - Check user_profiles table after creating accounts

3. **Continue Development**
   - Build the dashboard pages
   - Implement course management
   - Add enrollment functionality

## Troubleshooting

### Database Connection Issues
- Verify your `.env.local` file has correct credentials
- Check that Supabase project is active
- Ensure database schema was run successfully

### Authentication Issues
- Verify email authentication is enabled in Supabase
- Check email templates are configured
- Look for errors in browser console

### Type Errors
- Run `npm run type-check` to identify issues
- Ensure all dependencies are installed

## Support

If you encounter issues:
1. Check the browser console for errors
2. Check Supabase logs in the dashboard
3. Verify all environment variables are set correctly
4. Ensure database schema was executed successfully

