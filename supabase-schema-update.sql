-- =========================================================================
-- North Caloocan Emergency Communication System
-- Supabase Schema Update: Resident Users, Email OTP, and Acknowledgments
-- Run this in your Supabase Dashboard -> SQL Editor -> New query -> Run
-- =========================================================================

-- 1. Create Resident Users Table
CREATE TABLE IF NOT EXISTS public.resident_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    city TEXT DEFAULT 'North Caloocan City',
    barangay TEXT NOT NULL,
    purok_subdivision TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    device_id TEXT,
    email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create Email OTP Verifications Table
CREATE TABLE IF NOT EXISTS public.otp_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    otp_code VARCHAR(6) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Enhance Notification Acknowledgements Table
ALTER TABLE public.notification_acknowledgements 
ADD COLUMN IF NOT EXISTS resident_name TEXT,
ADD COLUMN IF NOT EXISTS email TEXT,
ADD COLUMN IF NOT EXISTS barangay TEXT,
ADD COLUMN IF NOT EXISTS purok_subdivision TEXT;

-- 4. Allow 'INFORMATIVE' in alerts priority check constraint
ALTER TABLE public.alerts DROP CONSTRAINT IF EXISTS alerts_priority_check;
ALTER TABLE public.alerts ADD CONSTRAINT alerts_priority_check 
    CHECK (priority IN ('EMERGENCY', 'WARNING', 'NORMAL', 'INFORMATIVE'));

-- 5. Enable public read and write access (Disable blocking RLS for these tables)
ALTER TABLE public.resident_users DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_verifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_acknowledgements DISABLE ROW LEVEL SECURITY;

-- Grant permissions to anon and authenticated roles
GRANT ALL ON TABLE public.resident_users TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.otp_verifications TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.notification_acknowledgements TO anon, authenticated, service_role;

