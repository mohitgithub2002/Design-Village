import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import AILearningAssistant from "@/components/AILearningAssistant";
import { 
  ArrowLeft, 
  Play, 
  CheckCircle, 
  Clock, 
  FileText, 
  Video,
  ExternalLink,
  HelpCircle,
  Users,
  MessageCircle
} from "lucide-react";

interface Course {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  instructor: {
    display_name: string;
  };
}

interface Section {
  id: string;
  title: string;
  description: string;
  position: number;
}

interface Lesson {
  id: string;
  title: string;
  description: string;
  type: string;
  duration_minutes: number;
  is_preview: boolean;
  position: number;
  section_id: string;
  content_url: string;
}

interface LessonProgress {
  id: string;
  lesson_id: string;
  status: string;
  completed_at: string | null;
  watch_time_seconds: number;
}

interface Enrollment {
  id: string;
  progress_percentage: number;
  last_accessed_at: string;
}

const LearnCourse = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [course, setCourse] = useState<Course | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [lessonProgress, setLessonProgress] = useState<LessonProgress[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(false);

  useEffect(() => {
    if (!user && !loading) {
      navigate("/auth");
      return;
    }

    if (user && courseId) {
      fetchCourseData();
    }
  }, [user, loading, navigate, courseId]);

  const fetchCourseData = async () => {
    if (!courseId || !user) return;

    try {
      // Check enrollment first
      const { data: enrollmentData, error: enrollmentError } = await supabase
        .from('enrollments')
        .select('*')
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .maybeSingle();

      if (enrollmentError) {
        console.error('Error fetching enrollment:', enrollmentError);
        toast({
          title: "Access denied",
          description: "You need to enroll in this course first",
          variant: "destructive",
        });
        navigate(`/courses/${courseId}`);
        return;
      }

      if (!enrollmentData) {
        toast({
          title: "Not enrolled",
          description: "You need to enroll in this course first",
          variant: "destructive",
        });
        navigate(`/courses/${courseId}`);
        return;
      }

      setEnrollment(enrollmentData);

      // Fetch course details with instructor
      const { data: courseData, error: courseError } = await supabase
        .from('courses')
        .select(`
          *,
          profiles!courses_instructor_id_fkey (
            display_name
          )
        `)
        .eq('id', courseId)
        .single();

      if (courseError) {
        throw courseError;
      }

      setCourse({
        ...courseData,
        instructor: courseData.profiles || { display_name: 'Unknown Instructor' }
      });

      // Fetch sections
      const { data: sectionsData, error: sectionsError } = await supabase
        .from('course_sections')
        .select('*')
        .eq('course_id', courseId)
        .order('position');

      if (sectionsError) {
        throw sectionsError;
      }

      setSections(sectionsData || []);

      // Fetch lessons
      const { data: lessonsData, error: lessonsError } = await supabase
        .from('lessons')
        .select('*')
        .eq('course_id', courseId)
        .order('position');

      if (lessonsError) {
        throw lessonsError;
      }

      setLessons(lessonsData || []);

      // Fetch lesson progress
      const { data: progressData, error: progressError } = await supabase
        .from('lesson_progress')
        .select('*')
        .eq('user_id', user.id)
        .eq('course_id', courseId);

      if (progressError) {
        console.error('Error fetching progress:', progressError);
      } else {
        setLessonProgress(progressData || []);
      }

      // Select first lesson if none selected
      if (lessonsData && lessonsData.length > 0) {
        setSelectedLesson(lessonsData[0]);
      }

    } catch (error) {
      console.error('Error fetching course data:', error);
      toast({
        title: "Error",
        description: "Failed to load course content",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getYouTubeEmbedUrl = (url: string) => {
    // Extract video ID from various YouTube URL formats
    let videoId = '';
    
    if (url.includes('youtube.com/watch?v=')) {
      videoId = url.split('youtube.com/watch?v=')[1].split('&')[0];
    } else if (url.includes('youtu.be/')) {
      videoId = url.split('youtu.be/')[1].split('?')[0];
    } else if (url.includes('youtube.com/embed/')) {
      videoId = url.split('youtube.com/embed/')[1].split('?')[0];
    }
    
    // Return embed URL with all controls enabled
    return `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&showinfo=1&controls=1&fs=1&cc_load_policy=0&iv_load_policy=1&autohide=0`;
  };

  const getLessonIcon = (type: string) => {
    switch (type) {
      case 'video':
        return <Video className="h-4 w-4" />;
      case 'document':
        return <FileText className="h-4 w-4" />;
      case 'quiz':
        return <HelpCircle className="h-4 w-4" />;
      case 'assignment':
        return <Users className="h-4 w-4" />;
      case 'external_link':
        return <ExternalLink className="h-4 w-4" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const getLessonProgress = (lessonId: string) => {
    return lessonProgress.find(p => p.lesson_id === lessonId);
  };

  const markLessonComplete = async (lessonId: string) => {
    if (!user || !courseId) return;

    try {
      const { error } = await supabase
        .from('lesson_progress')
        .upsert({
          user_id: user.id,
          lesson_id: lessonId,
          course_id: courseId,
          status: 'completed',
          completed_at: new Date().toISOString()
        }, {
          onConflict: 'user_id,lesson_id'
        });

      if (error) {
        throw error;
      }

      // Update local state
      setLessonProgress(prev => {
        const existing = prev.find(p => p.lesson_id === lessonId);
        if (existing) {
          return prev.map(p => 
            p.lesson_id === lessonId 
              ? { ...p, status: 'completed', completed_at: new Date().toISOString() }
              : p
          );
        } else {
          return [...prev, {
            id: '',
            lesson_id: lessonId,
            status: 'completed',
            completed_at: new Date().toISOString(),
            watch_time_seconds: 0
          }];
        }
      });

      toast({
        title: "Lesson completed!",
        description: "Your progress has been saved.",
      });

    } catch (error) {
      console.error('Error marking lesson complete:', error);
      toast({
        title: "Error",
        description: "Failed to save progress",
        variant: "destructive",
      });
    }
  };

  const completedLessons = lessonProgress.filter(p => p.status === 'completed').length;
  const totalLessons = lessons.length;
  const progressPercentage = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  if (loading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading course...</p>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Course not found</h1>
          <Link to="/courses">
            <Button>Back to Courses</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="sm" onClick={() => navigate(`/courses/${courseId}`)}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Course
              </Button>
              <div>
                <h1 className="text-xl font-semibold">{course.title}</h1>
                <p className="text-sm text-muted-foreground">by {course.instructor.display_name}</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Progress</p>
                <p className="font-medium">{completedLessons}/{totalLessons} lessons</p>
              </div>
              <Progress value={progressPercentage} className="w-32" />
              <span className="text-sm font-medium">{progressPercentage}%</span>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar - Course Content */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Course Content</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[calc(100vh-300px)] overflow-y-auto">
                  {sections.map((section) => {
                    const sectionLessons = lessons.filter(l => l.section_id === section.id);
                    
                    return (
                      <div key={section.id} className="border-b last:border-b-0">
                        <div className="p-4 bg-muted/30">
                          <h3 className="font-medium text-sm">{section.title}</h3>
                          {section.description && (
                            <p className="text-xs text-muted-foreground mt-1">{section.description}</p>
                          )}
                        </div>
                        <div className="divide-y">
                          {sectionLessons.map((lesson) => {
                            const progress = getLessonProgress(lesson.id);
                            const isCompleted = progress?.status === 'completed';
                            const isSelected = selectedLesson?.id === lesson.id;

                            return (
                              <button
                                key={lesson.id}
                                onClick={() => setSelectedLesson(lesson)}
                                className={`w-full text-left p-3 hover:bg-muted/50 transition-colors ${
                                  isSelected ? 'bg-primary/10 border-r-2 border-r-primary' : ''
                                }`}
                              >
                                <div className="flex items-start space-x-3">
                                  <div className="flex-shrink-0 mt-0.5">
                                    {isCompleted ? (
                                      <CheckCircle className="h-4 w-4 text-green-600" />
                                    ) : (
                                      getLessonIcon(lesson.type)
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className={`text-sm font-medium ${
                                      isSelected ? 'text-primary' : 'text-foreground'
                                    }`}>
                                      {lesson.title}
                                    </p>
                                    <div className="flex items-center space-x-2 mt-1">
                                      <Clock className="h-3 w-3 text-muted-foreground" />
                                      <span className="text-xs text-muted-foreground">
                                        {lesson.duration_minutes} min
                                      </span>
                                      {lesson.is_preview && (
                                        <Badge variant="secondary" className="text-xs">
                                          Preview
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content - Lesson Player (Full Width) */}
          <div className="lg:col-span-3">
            {selectedLesson ? (
              <Card className="h-full">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-xl">{selectedLesson.title}</CardTitle>
                      <div className="flex items-center space-x-4 mt-2">
                        <div className="flex items-center space-x-1">
                          {getLessonIcon(selectedLesson.type)}
                          <span className="text-sm text-muted-foreground capitalize">
                            {selectedLesson.type.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">
                            {selectedLesson.duration_minutes} minutes
                          </span>
                        </div>
                      </div>
                    </div>
                    <Button
                      onClick={() => markLessonComplete(selectedLesson.id)}
                      disabled={getLessonProgress(selectedLesson.id)?.status === 'completed'}
                      size="sm"
                    >
                      {getLessonProgress(selectedLesson.id)?.status === 'completed' ? (
                        <>
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Completed
                        </>
                      ) : (
                        'Mark Complete'
                      )}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Lesson Content - Full Screen */}
                  <div className="space-y-4">
                     {selectedLesson.type === 'video' && selectedLesson.content_url ? (
                      <div className="w-full bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16/9', minHeight: '400px' }}>
                        {selectedLesson.content_url.includes('youtube.com') || selectedLesson.content_url.includes('youtu.be') ? (
                          <iframe
                            className="w-full h-full"
                            src={getYouTubeEmbedUrl(selectedLesson.content_url)}
                            title={selectedLesson.title}
                            frameBorder="0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        ) : (
                          <video
                            className="w-full h-full"
                            controls
                            preload="metadata"
                            onError={(e) => {
                              console.error('Video loading error:', e);
                            }}
                            onLoadStart={() => console.log('Video loading started')}
                            onCanPlay={() => console.log('Video can play')}
                          >
                            <source src={selectedLesson.content_url} type="video/mp4" />
                            <source src={selectedLesson.content_url} type="video/webm" />
                            <source src={selectedLesson.content_url} type="video/ogg" />
                            <p className="text-white p-4">
                              Your browser doesn't support HTML5 video. 
                              <a href={selectedLesson.content_url} className="underline ml-1">
                                Download the video
                              </a>
                            </p>
                          </video>
                        )}
                      </div>
                    ) : selectedLesson.type === 'document' && selectedLesson.content_url ? (
                      <div className="w-full bg-white rounded-lg border overflow-hidden" style={{ minHeight: '600px' }}>
                        <iframe
                          src={selectedLesson.content_url}
                          className="w-full h-full"
                          style={{ minHeight: '600px' }}
                          title={selectedLesson.title}
                        />
                      </div>
                    ) : selectedLesson.type === 'external_link' && selectedLesson.content_url ? (
                      <div className="border rounded-lg p-8 text-center">
                        <ExternalLink className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <p className="text-muted-foreground mb-6 text-lg">External Resource</p>
                        <Button size="lg" asChild>
                          <a href={selectedLesson.content_url} target="_blank" rel="noopener noreferrer">
                            Open Resource
                          </a>
                        </Button>
                      </div>
                    ) : (
                      <div className="w-full bg-muted rounded-lg flex items-center justify-center" style={{ minHeight: '400px' }}>
                        <div className="text-center">
                          {getLessonIcon(selectedLesson.type)}
                          <p className="text-muted-foreground mt-2 text-lg">
                            {selectedLesson.type.replace('_', ' ')} content
                          </p>
                          <p className="text-muted-foreground/60 text-sm mt-2">
                            Content will be available soon
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <Separator />

                  {/* Lesson Description */}
                  {selectedLesson.description && (
                    <div>
                      <h3 className="font-medium mb-2">About this lesson</h3>
                      <p className="text-muted-foreground">{selectedLesson.description}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card className="h-full">
                <CardContent className="flex items-center justify-center py-12 h-full">
                  <div className="text-center">
                    <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground text-lg">Select a lesson to start learning</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Floating Chat Button */}
      <Sheet open={isChatOpen} onOpenChange={setIsChatOpen}>
        <SheetTrigger asChild>
          <Button
            size="lg"
            className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 z-50"
          >
            <MessageCircle className="h-6 w-6" />
          </Button>
        </SheetTrigger>
        <SheetContent className="w-[400px] sm:w-[500px] p-0">
          <SheetHeader className="p-6 border-b">
            <SheetTitle>AI Learning Assistant</SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100vh-120px)]">
            <AILearningAssistant 
              lessonContext={selectedLesson ? {
                title: selectedLesson.title,
                description: selectedLesson.description,
                type: selectedLesson.type,
                content_url: selectedLesson.content_url
              } : undefined}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default LearnCourse;