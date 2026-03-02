#!/bin/bash
# Supabase Database Setup Script
# 
# Usage:
# 1. Update DATABASE_URL in .env with your Supabase password
# 2. Run: npx tsx scripts/setup-supabase.ts
#

echo "=========================================="
echo "Jules Orchestrator - Supabase Setup"
echo "=========================================="
echo ""
echo "This script will push your Prisma schema to Supabase."
echo ""
echo "Before continuing, make sure:"
echo "1. You have updated DATABASE_URL in .env with your Supabase password"
echo "2. The connection string should look like:"
echo "   postgresql://postgres:[YOUR_PASSWORD]@db.unbakyfgbvldamvdrnxu.supabase.co:5432/postgres"
echo ""
echo "To update your .env file, run:"
echo '  DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@db.unbakyfgbvldamvdrnxu.supabase.co:5432/postgres"'
echo ""
read -p "Press Enter to continue..."
echo ""

# Run Prisma DB push
echo "Pushing schema to Supabase..."
npx prisma db push

echo ""
echo "=========================================="
echo "Setup complete!"
echo "=========================================="
echo ""
echo "Next steps:"
echo "1. Go to Supabase Dashboard -> SQL Editor"
echo "2. Copy and run the contents of scripts/supabase-setup.sql"
echo "3. This will create RLS policies for security"
echo ""
