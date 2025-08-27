-- Ensure functions use fixed search_path and backfill progress

-- 1) Recreate our functions with SET search_path TO 'public'
CREATE OR REPLACE FUNCTION public.update_enrollment_progress(enrollment_user_id UUID, enrollment_course_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  total_lessons_count INTEGER;
  completed_lessons_count INTEGER;
  progress_percent INTEGER;
BEGIN
  SELECT total_lessons INTO total_lessons_count
  FROM courses
  WHERE id = enrollment_course_id;

  SELECT COUNT(*) INTO completed_lessons_count
  FROM lesson_progress
  WHERE user_id = enrollment_user_id
    AND course_id = enrollment_course_id
    AND status = 'completed';

  IF total_lessons_count > 0 THEN
    progress_percent := ROUND((completed_lessons_count::DECIMAL / total_lessons_count::DECIMAL) * 100);
  ELSE
    progress_percent := 0;
  END IF;

  UPDATE enrollments
  SET progress_percentage = progress_percent,
      last_accessed_at = now()
  WHERE user_id = enrollment_user_id
    AND course_id = enrollment_course_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_course_total_lessons()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE courses
    SET total_lessons = (
      SELECT COUNT(*) FROM lessons WHERE course_id = OLD.course_id
    )
    WHERE id = OLD.course_id;
    RETURN OLD;
  ELSE
    UPDATE courses
    SET total_lessons = (
      SELECT COUNT(*) FROM lessons WHERE course_id = NEW.course_id
    )
    WHERE id = NEW.course_id;
    RETURN NEW;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_update_enrollment_progress()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM update_enrollment_progress(OLD.user_id, OLD.course_id);
    RETURN OLD;
  ELSE
    PERFORM update_enrollment_progress(NEW.user_id, NEW.course_id);
    RETURN NEW;
  END IF;
END;
$$;

-- 2) Also fix existing function without search_path
CREATE OR REPLACE FUNCTION public.update_lesson_progress_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 3) Backfill progress for all existing enrollments
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT user_id, course_id FROM enrollments LOOP
    PERFORM update_enrollment_progress(r.user_id, r.course_id);
  END LOOP;
END;
$$;