-- ============================================================================
-- CLEAN INSTALLATION SCRIPT FOR SUPABASE
-- This script will drop existing tables and recreate them from scratch
-- ============================================================================

-- Drop existing triggers first
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
DROP TRIGGER IF EXISTS update_drafts_updated_at ON drafts;
DROP TRIGGER IF EXISTS update_scheduled_content_updated_at ON scheduled_content;
DROP TRIGGER IF EXISTS update_analytics_updated_at ON analytics;
DROP TRIGGER IF EXISTS update_platform_connections_updated_at ON platform_connections;

-- Drop existing tables (in reverse order of dependencies)
DROP TABLE IF EXISTS platform_connections CASCADE;
DROP TABLE IF EXISTS analytics CASCADE;
DROP TABLE IF EXISTS scheduled_content CASCADE;
DROP TABLE IF EXISTS drafts CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;

-- Drop function
DROP FUNCTION IF EXISTS update_updated_at_column CASCADE;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- CREATE TABLES
-- ============================================================================

-- Profiles table (extends Supabase Auth)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name VARCHAR(255),
  avatar TEXT,
  timezone VARCHAR(100) DEFAULT 'UTC',
  preferences JSONB DEFAULT '{"defaultTone": "professional", "defaultPlatforms": [], "autoSaveInterval": 30, "notificationsEnabled": true}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Drafts table
CREATE TABLE drafts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  images JSONB DEFAULT '[]'::jsonb,
  hashtags TEXT[] DEFAULT '{}',
  tone VARCHAR(50),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Scheduled content table
CREATE TABLE scheduled_content (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  draft_id UUID REFERENCES drafts(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  images JSONB DEFAULT '[]'::jsonb,
  hashtags TEXT[] DEFAULT '{}',
  platforms TEXT[] NOT NULL,
  publish_time TIMESTAMP WITH TIME ZONE NOT NULL,
  status VARCHAR(20) DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_status CHECK (status IN ('pending', 'publishing', 'published', 'failed', 'cancelled'))
);

-- Analytics table
CREATE TABLE analytics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content_id UUID NOT NULL,
  platform VARCHAR(20) NOT NULL,
  metric_type VARCHAR(50) NOT NULL,
  metric_value NUMERIC NOT NULL,
  sentiment_score NUMERIC,
  collected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_platform CHECK (platform IN ('twitter', 'instagram', 'facebook', 'youtube'))
);

-- Platform connections table
CREATE TABLE platform_connections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  platform VARCHAR(20) NOT NULL,
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_expires_at TIMESTAMP WITH TIME ZONE,
  platform_user_id VARCHAR(255),
  platform_username VARCHAR(255),
  connected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_used_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_platform_connection CHECK (platform IN ('twitter', 'instagram', 'facebook', 'youtube')),
  UNIQUE(user_id, platform)
);

-- ============================================================================
-- CREATE INDEXES
-- ============================================================================

-- Drafts indexes
CREATE INDEX idx_drafts_user_id ON drafts(user_id);
CREATE INDEX idx_drafts_created_at ON drafts(created_at DESC);
CREATE INDEX idx_drafts_updated_at ON drafts(updated_at DESC);
CREATE INDEX idx_drafts_user_updated ON drafts(user_id, updated_at DESC);

-- Scheduled content indexes
CREATE INDEX idx_scheduled_content_user_id ON scheduled_content(user_id);
CREATE INDEX idx_scheduled_content_publish_time ON scheduled_content(publish_time);
CREATE INDEX idx_scheduled_content_status ON scheduled_content(status);
CREATE INDEX idx_scheduled_content_user_status ON scheduled_content(user_id, status);
CREATE INDEX idx_scheduled_content_user_publish_time ON scheduled_content(user_id, publish_time);
CREATE INDEX idx_scheduled_content_status_publish_time ON scheduled_content(status, publish_time) WHERE status = 'pending';

-- Analytics indexes
CREATE INDEX idx_analytics_user_platform ON analytics(user_id, platform);
CREATE INDEX idx_analytics_collected_at ON analytics(collected_at DESC);
CREATE INDEX idx_analytics_user_collected ON analytics(user_id, collected_at DESC);
CREATE INDEX idx_analytics_content_platform ON analytics(content_id, platform);
CREATE INDEX idx_analytics_user_platform_collected ON analytics(user_id, platform, collected_at DESC);
CREATE INDEX idx_analytics_metric_type ON analytics(metric_type);

-- Platform connections indexes
CREATE INDEX idx_platform_connections_user_id ON platform_connections(user_id);
CREATE INDEX idx_platform_connections_platform ON platform_connections(platform);
CREATE INDEX idx_platform_connections_user_platform ON platform_connections(user_id, platform);

-- ============================================================================
-- CREATE TRIGGER FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- CREATE TRIGGERS
-- ============================================================================

CREATE TRIGGER update_profiles_updated_at 
  BEFORE UPDATE ON profiles
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_drafts_updated_at 
  BEFORE UPDATE ON drafts
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_scheduled_content_updated_at 
  BEFORE UPDATE ON scheduled_content
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_analytics_updated_at 
  BEFORE UPDATE ON analytics
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_platform_connections_updated_at 
  BEFORE UPDATE ON platform_connections
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE scheduled_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_connections ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- CREATE RLS POLICIES - PROFILES
-- ============================================================================

CREATE POLICY "Users can view their own profile" 
  ON profiles FOR SELECT 
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
  ON profiles FOR UPDATE 
  USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" 
  ON profiles FOR INSERT 
  WITH CHECK (auth.uid() = id);

-- ============================================================================
-- CREATE RLS POLICIES - DRAFTS
-- ============================================================================

CREATE POLICY "Users can view their own drafts" 
  ON drafts FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own drafts" 
  ON drafts FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own drafts" 
  ON drafts FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own drafts" 
  ON drafts FOR DELETE 
  USING (auth.uid() = user_id);

-- ============================================================================
-- CREATE RLS POLICIES - SCHEDULED CONTENT
-- ============================================================================

CREATE POLICY "Users can view their own scheduled content" 
  ON scheduled_content FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own scheduled content" 
  ON scheduled_content FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own scheduled content" 
  ON scheduled_content FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own scheduled content" 
  ON scheduled_content FOR DELETE 
  USING (auth.uid() = user_id);

-- ============================================================================
-- CREATE RLS POLICIES - ANALYTICS
-- ============================================================================

CREATE POLICY "Users can view their own analytics" 
  ON analytics FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own analytics" 
  ON analytics FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- CREATE RLS POLICIES - PLATFORM CONNECTIONS
-- ============================================================================

CREATE POLICY "Users can view their own platform connections" 
  ON platform_connections FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own platform connections" 
  ON platform_connections FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own platform connections" 
  ON platform_connections FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own platform connections" 
  ON platform_connections FOR DELETE 
  USING (auth.uid() = user_id);

-- ============================================================================
-- SETUP COMPLETE
-- ============================================================================
-- All tables, indexes, triggers, and RLS policies have been created successfully!
