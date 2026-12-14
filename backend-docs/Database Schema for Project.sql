-- ─────────────────────────────────────────
-- ENUMS
-- ─────────────────────────────────────────
-- NOTE: 'clinic' was retired in Dec 2026 (enum value kept; Postgres cannot drop enum values) and 'provider' was added later.
CREATE TYPE user_role AS ENUM ('dentist', 'dso', 'admin', 'clinic');
CREATE TYPE lead_status AS ENUM ('pending_review', 'approved', 'in_discussion', 'waitlisted', 'declined');
CREATE TYPE applicant_type AS ENUM ('dentist', 'dso');
CREATE TYPE booking_status AS ENUM ('pending', 'booked', 'active', 'completed', 'cancelled');
CREATE TYPE payment_status AS ENUM ('pending', 'deposit_paid', 'paid_in_full', 'refunded', 'partial_refund');
CREATE TYPE case_status AS ENUM ('awaiting_submission', 'instructor_submitted', 'admin_confirmed', 'refund_flagged');
CREATE TYPE commission_status AS ENUM ('pending', 'approved', 'held_refund_review');
CREATE TYPE refund_status AS ENUM ('decision_pending', 'resolved_full', 'resolved_partial', 'resolved_no_refund');
CREATE TYPE fund_type AS ENUM ('self_funded', 'employer_funded');

-- ─────────────────────────────────────────
-- USERS (mirrors Supabase auth.users)
-- ─────────────────────────────────────────
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'dentist',
  first_name TEXT,
  last_name TEXT,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  country TEXT,
  state TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- DSOs
-- ─────────────────────────────────────────
CREATE TABLE dsos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES users(id),
  name TEXT NOT NULL,
  contact_name TEXT,
  contact_role TEXT,
  email TEXT,
  phone TEXT,
  location_count INT,
  associate_count TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- REPS (referral / sales reps)
-- ─────────────────────────────────────────
CREATE TABLE reps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  code TEXT UNIQUE NOT NULL,          -- e.g. "JS-2026"
  commission_rate NUMERIC(4,3) NOT NULL DEFAULT 0.07,
  status TEXT NOT NULL DEFAULT 'active',
  leads_count INT DEFAULT 0,
  conversions_count INT DEFAULT 0,
  total_earned NUMERIC(10,2) DEFAULT 0,
  pending_amount NUMERIC(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- DESTINATIONS
-- ─────────────────────────────────────────
CREATE TABLE destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country TEXT NOT NULL,
  city TEXT NOT NULL,
  flag TEXT,
  focus TEXT,
  description TEXT,
  image_url TEXT,
  is_active BOOL DEFAULT TRUE
);

-- ─────────────────────────────────────────
-- PROGRAMS
-- ─────────────────────────────────────────
CREATE TABLE programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_id UUID REFERENCES destinations(id),
  title TEXT NOT NULL,
  subtitle TEXT,
  description TEXT,
  instructor TEXT,
  duration TEXT,                       -- "5 Days"
  level TEXT,                          -- "Intermediate"
  price NUMERIC(10,2),
  case_minimum INT,
  badge TEXT,
  next_date TEXT,
  is_active BOOL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- APPLICATIONS (leads)
-- ─────────────────────────────────────────
CREATE TABLE applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Applicant
  user_id UUID REFERENCES users(id),
  dso_id UUID REFERENCES dsos(id),    -- null for individual dentists
  type applicant_type NOT NULL DEFAULT 'dentist',
  -- Personal info
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  country TEXT,
  state TEXT,
  -- Clinical info
  experience TEXT,
  procedure_interest TEXT,
  case_description TEXT,
  case_count INT,
  destination TEXT,
  -- Timeline & funding
  date_start DATE,
  date_end DATE,
  funded fund_type,
  budget NUMERIC(10,2),
  currency TEXT DEFAULT 'USD',
  additional_notes TEXT,
  -- Admin
  status lead_status DEFAULT 'pending_review',
  program_suitability TEXT,
  rep_id UUID REFERENCES reps(id),
  rep_code TEXT,
  admin_notes TEXT,
  applied_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- DSO CONSULTATION REQUESTS
-- ─────────────────────────────────────────
CREATE TABLE dso_consultations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dso_id UUID REFERENCES dsos(id),
  org_name TEXT NOT NULL,
  contact_name TEXT,
  contact_role TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  location_count INT,
  associate_count TEXT,
  specialty_focus TEXT,
  current_training TEXT,
  training_goal TEXT,
  timeline TEXT,
  budget TEXT,
  preferred_destination TEXT,
  additional_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- BOOKINGS / ENROLLMENTS
-- ─────────────────────────────────────────
CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES applications(id),
  user_id UUID REFERENCES users(id),
  program_id UUID REFERENCES programs(id),
  dso_id UUID REFERENCES dsos(id),    -- null for individual
  -- Program details (snapshot at booking)
  program_title TEXT,
  destination TEXT,
  clinic TEXT,
  instructor TEXT,
  dates TEXT,
  -- Status
  status booking_status DEFAULT 'pending',
  days_until INT,
  -- Clinical commitment
  minimum_cases INT,
  expected_cases INT,
  case_types TEXT[],
  variability_disclaimer TEXT,
  -- Payment
  payment_status payment_status DEFAULT 'pending',
  total_price NUMERIC(10,2),
  deposit_amount NUMERIC(10,2),
  deposit_paid_at TIMESTAMPTZ,
  balance_due_date DATE,
  fully_paid_at TIMESTAMPTZ,
  -- Concierge
  accommodation TEXT,
  check_in DATE,
  check_out DATE,
  transfer_info TEXT,
  whatsapp_line TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- VISA / CONCIERGE CHECKLIST ITEMS
-- ─────────────────────────────────────────
CREATE TABLE concierge_checklist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE,
  item TEXT NOT NULL,
  is_done BOOL DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- MATERIALS (pre-program PDFs etc.)
-- ─────────────────────────────────────────
CREATE TABLE materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  type TEXT,                            -- "PDF", "Video"
  file_size TEXT,
  file_url TEXT,
  is_released BOOL DEFAULT FALSE,
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- COHORTS (DSO groups)
-- ─────────────────────────────────────────
CREATE TABLE cohorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dso_id UUID REFERENCES dsos(id),
  program_id UUID REFERENCES programs(id),
  program_title TEXT,
  destination TEXT,
  dates TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE cohort_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id UUID REFERENCES cohorts(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES bookings(id),
  user_id UUID REFERENCES users(id),
  status booking_status DEFAULT 'booked',
  cases_completed INT,
  completion TEXT                       -- "Certified", "Partial" etc.
);

-- ─────────────────────────────────────────
-- CASE LOGS (submitted by clinic instructors)
-- ─────────────────────────────────────────
CREATE TABLE case_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id),
  user_id UUID REFERENCES users(id),
  program_title TEXT,
  destination TEXT,
  instructor TEXT,
  expected_cases INT,
  actual_cases INT,
  case_types TEXT[],
  notes TEXT,
  submitted_at TIMESTAMPTZ,
  status case_status DEFAULT 'awaiting_submission',
  confirmed_at TIMESTAMPTZ,
  refund_flag BOOL DEFAULT FALSE,
  refund_deadline DATE,
  payout_deadline DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- REFUND FLAGS
-- ─────────────────────────────────────────
CREATE TABLE refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_log_id UUID REFERENCES case_logs(id),
  booking_id UUID REFERENCES bookings(id),
  user_id UUID REFERENCES users(id),
  dentist_name TEXT,
  program TEXT,
  paid_amount NUMERIC(10,2),
  expected_cases INT,
  actual_cases INT,
  flag_date DATE,
  decision_deadline DATE,
  payout_deadline DATE,
  status refund_status DEFAULT 'decision_pending',
  decision TEXT,                        -- "full" | "partial" | "none"
  resolution_note TEXT,
  refund_amount NUMERIC(10,2),
  notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- COMMISSIONS
-- ─────────────────────────────────────────
CREATE TABLE commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rep_id UUID REFERENCES reps(id),
  application_id UUID REFERENCES applications(id),
  booking_id UUID REFERENCES bookings(id),
  dentist_name TEXT,
  program TEXT,
  sale_amount NUMERIC(10,2),
  commission_pct NUMERIC(4,3),
  commission_amount NUMERIC(10,2),
  status commission_status DEFAULT 'pending',
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- CERTIFICATES
-- ─────────────────────────────────────────
CREATE TABLE certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id),
  user_id UUID REFERENCES users(id),
  case_log_id UUID REFERENCES case_logs(id),
  ce_credits INT,
  issued_at TIMESTAMPTZ DEFAULT NOW(),
  pdf_url TEXT,
  case_summary TEXT
);

-- ─────────────────────────────────────────
-- INDEXES
-- ─────────────────────────────────────────
CREATE INDEX idx_applications_status ON applications(status);
CREATE INDEX idx_applications_email ON applications(email);
CREATE INDEX idx_bookings_user ON bookings(user_id);
CREATE INDEX idx_case_logs_booking ON case_logs(booking_id);
CREATE INDEX idx_commissions_rep ON commissions(rep_id);
CREATE INDEX idx_commissions_status ON commissions(status);
