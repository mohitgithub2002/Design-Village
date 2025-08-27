-- Update total_lessons count for existing courses
UPDATE courses 
SET total_lessons = (
  SELECT COUNT(*) 
  FROM lessons 
  WHERE lessons.course_id = courses.id
);

-- Create function to calculate and update enrollment progress
CREATE OR REPLACE FUNCTION update_enrollment_progress(enrollment_user_id UUID, enrollment_course_id UUID)
RETURNS void AS $$
DECLARE
  total_lessons_count INTEGER;
  completed_lessons_count INTEGER;
  progress_percent INTEGER;
BEGIN
  -- Get total lessons for the course
  SELECT total_lessons INTO total_lessons_count
  FROM courses
  WHERE id = enrollment_course_id;
  
  -- Get completed lessons count for the user
  SELECT COUNT(*) INTO completed_lessons_count
  FROM lesson_progress
  WHERE user_id = enrollment_user_id 
    AND course_id = enrollment_course_id 
    AND status = 'completed';
  
  -- Calculate progress percentage
  IF total_lessons_count > 0 THEN
    progress_percent := ROUND((completed_lessons_count::DECIMAL / total_lessons_count::DECIMAL) * 100);
  ELSE
    progress_percent := 0;
  END IF;
  
  -- Update enrollment progress
  UPDATE enrollments
  SET progress_percentage = progress_percent,
      last_accessed_at = now()
  WHERE user_id = enrollment_user_id 
    AND course_id = enrollment_course_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger function to update course total_lessons when lessons are added/removed
CREATE OR REPLACE FUNCTION update_course_total_lessons()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE courses 
    SET total_lessons = (
      SELECT COUNT(*) 
      FROM lessons 
      WHERE course_id = OLD.course_id
    )
    WHERE id = OLD.course_id;
    RETURN OLD;
  ELSE
    UPDATE courses 
    SET total_lessons = (
      SELECT COUNT(*) 
      FROM lessons 
      WHERE course_id = NEW.course_id
    )
    WHERE id = NEW.course_id;
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to automatically update course total_lessons
DROP TRIGGER IF EXISTS trigger_update_course_total_lessons ON lessons;
CREATE TRIGGER trigger_update_course_total_lessons
  AFTER INSERT OR DELETE ON lessons
  FOR EACH ROW
  EXECUTE FUNCTION update_course_total_lessons();

-- Create trigger function to update enrollment progress when lesson progress changes
CREATE OR REPLACE FUNCTION trigger_update_enrollment_progress()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM update_enrollment_progress(OLD.user_id, OLD.course_id);
    RETURN OLD;
  ELSE
    PERFORM update_enrollment_progress(NEW.user_id, NEW.course_id);
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to automatically update enrollment progress
DROP TRIGGER IF EXISTS trigger_lesson_progress_update ON lesson_progress;
CREATE TRIGGER trigger_lesson_progress_update
  AFTER INSERT OR UPDATE OR DELETE ON lesson_progress
  FOR EACH ROW
  EXECUTE FUNCTION trigger_update_enrollment_progress();