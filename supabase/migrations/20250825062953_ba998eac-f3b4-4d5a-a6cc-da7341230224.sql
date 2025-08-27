-- Create enrollments table to track student course enrollments
CREATE TABLE public.enrollments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  course_id UUID NOT NULL,
  enrolled_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  progress_percentage INTEGER DEFAULT 0,
  last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'active'
);

-- Create lesson progress table to track individual lesson completion
CREATE TABLE public.lesson_progress (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  lesson_id UUID NOT NULL,
  course_id UUID NOT NULL,
  completed_at TIMESTAMP WITH TIME ZONE,
  watch_time_seconds INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'not_started',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on both tables
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;

-- RLS policies for enrollments
CREATE POLICY "Users can view their own enrollments" 
ON public.enrollments 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own enrollments" 
ON public.enrollments 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own enrollments" 
ON public.enrollments 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Instructors can view enrollments for their courses"
ON public.enrollments
FOR SELECT
USING (EXISTS (
  SELECT 1 FROM courses 
  WHERE courses.id = enrollments.course_id 
  AND courses.instructor_id = auth.uid()
));

-- RLS policies for lesson progress
CREATE POLICY "Users can manage their own lesson progress" 
ON public.lesson_progress 
FOR ALL
USING (auth.uid() = user_id);

CREATE POLICY "Instructors can view lesson progress for their courses"
ON public.lesson_progress
FOR SELECT
USING (EXISTS (
  SELECT 1 FROM courses 
  WHERE courses.id = lesson_progress.course_id 
  AND courses.instructor_id = auth.uid()
));

-- Add unique constraints to prevent duplicate enrollments/progress
ALTER TABLE public.enrollments 
ADD CONSTRAINT unique_user_course_enrollment 
UNIQUE (user_id, course_id);

ALTER TABLE public.lesson_progress 
ADD CONSTRAINT unique_user_lesson_progress 
UNIQUE (user_id, lesson_id);

-- Create function to update lesson progress timestamps
CREATE OR REPLACE FUNCTION public.update_lesson_progress_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_lesson_progress_updated_at
BEFORE UPDATE ON public.lesson_progress
FOR EACH ROW
EXECUTE FUNCTION public.update_lesson_progress_updated_at();