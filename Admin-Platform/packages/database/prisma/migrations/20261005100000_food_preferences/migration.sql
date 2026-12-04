ALTER TABLE "User"
  ADD COLUMN "foodPreference" TEXT,
  ADD COLUMN "foodInterests" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "preferencesCompleted" BOOLEAN NOT NULL DEFAULT false;
