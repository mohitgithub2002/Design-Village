-- Create courses table
CREATE TABLE public.courses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  subtitle TEXT,
  description TEXT,
  level TEXT CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  language TEXT DEFAULT 'en',
  price DECIMAL(10,2) DEFAULT 0,
  list_price DECIMAL(10,2),
  currency TEXT DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  thumbnail_url TEXT,
  preview_video_url TEXT,
  instructor_id UUID NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  total_duration_minutes INTEGER DEFAULT 0,
  total_lessons INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create course sections table
CREATE TABLE public.course_sections (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create lessons table
CREATE TABLE public.lessons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  section_id UUID REFERENCES public.course_sections(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL DEFAULT 'video' CHECK (type IN ('video', 'document', 'quiz', 'assignment', 'link')),
  content_url TEXT,
  duration_minutes INTEGER DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  is_preview BOOLEAN DEFAULT false,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create course categories table
CREATE TABLE public.course_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create course category mappings
CREATE TABLE public.course_category_mappings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.course_categories(id) ON DELETE CASCADE,
  UNIQUE(course_id, category_id)
);

-- Enable RLS on all tables
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_category_mappings ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for courses
CREATE POLICY "Anyone can view published courses" 
ON public.courses 
FOR SELECT 
USING (status = 'published');

CREATE POLICY "Instructors can view their own courses" 
ON public.courses 
FOR SELECT 
USING (instructor_id = auth.uid());

CREATE POLICY "Instructors can create courses" 
ON public.courses 
FOR INSERT 
WITH CHECK (instructor_id = auth.uid());

CREATE POLICY "Instructors can update their own courses" 
ON public.courses 
FOR UPDATE 
USING (instructor_id = auth.uid());

CREATE POLICY "Instructors can delete their own courses" 
ON public.courses 
FOR DELETE 
USING (instructor_id = auth.uid());

-- Create RLS policies for course sections
CREATE POLICY "Course sections are viewable with course access" 
ON public.course_sections 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.courses 
    WHERE id = course_id 
    AND (status = 'published' OR instructor_id = auth.uid())
  )
);

CREATE POLICY "Course owners can manage sections" 
ON public.course_sections 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.courses 
    WHERE id = course_id 
    AND instructor_id = auth.uid()
  )
);

-- Create RLS policies for lessons
CREATE POLICY "Lessons are viewable with course access" 
ON public.lessons 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.courses 
    WHERE id = course_id 
    AND (status = 'published' OR instructor_id = auth.uid())
  )
);

CREATE POLICY "Course owners can manage lessons" 
ON public.lessons 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.courses 
    WHERE id = course_id 
    AND instructor_id = auth.uid()
  )
);

-- Create RLS policies for categories
CREATE POLICY "Anyone can view categories" 
ON public.course_categories 
FOR SELECT 
USING (true);

CREATE POLICY "Instructors can view category mappings" 
ON public.course_category_mappings 
FOR SELECT 
USING (true);

CREATE POLICY "Course owners can manage category mappings" 
ON public.course_category_mappings 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.courses 
    WHERE id = course_id 
    AND instructor_id = auth.uid()
  )
);

-- Create indexes for better performance
CREATE INDEX idx_courses_status ON public.courses(status);
CREATE INDEX idx_courses_instructor ON public.courses(instructor_id);
CREATE INDEX idx_course_sections_course ON public.course_sections(course_id);
CREATE INDEX idx_lessons_course ON public.lessons(course_id);
CREATE INDEX idx_lessons_section ON public.lessons(section_id);

-- Create triggers for updated_at
CREATE TRIGGER update_courses_updated_at
BEFORE UPDATE ON public.courses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_course_sections_updated_at
BEFORE UPDATE ON public.course_sections
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_lessons_updated_at
BEFORE UPDATE ON public.lessons
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert some default categories
INSERT INTO public.course_categories (name, slug, description) VALUES
('Web Development', 'web-development', 'Frontend and backend web development courses'),
('Data Science', 'data-science', 'Data analysis, machine learning, and AI courses'),
('Design', 'design', 'UI/UX design, graphic design, and creative courses'),
('Business', 'business', 'Business strategy, entrepreneurship, and management'),
('Programming', 'programming', 'Programming languages and software development'),
('Marketing', 'marketing', 'Digital marketing, SEO, and growth strategies');