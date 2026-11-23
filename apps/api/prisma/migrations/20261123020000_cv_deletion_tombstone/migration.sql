-- Hide a CV before removing private bytes; retain retry state on filesystem failure.
ALTER TABLE "Cv" ADD COLUMN "deletedAt" TIMESTAMP(3);
