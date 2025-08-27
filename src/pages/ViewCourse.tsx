import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Clock, Star, DollarSign, Edit, Play, FileText, Video, ExternalLink, HelpCircle, Users, CheckCircle, Lock } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Course {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  level: string;
  price: number;
  currency: string;
  status: string;
  thumbnail_url: string;
  total_lessons: number;
  total_duration_minutes: number;
  instructor_id: string;
  instructor: {
    display_name: string;
  };
  categories: {
    name: string;
  }[];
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
}

export default function ViewCourse() {
  const { courseId } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [course, setCourse] = useState<Course | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
      return;
    }

    if (user && courseId) {
      fetchCourse();
      fetchSectionsAndLessons();
      checkEnrollment();
    }
  }, [user, loading, navigate, courseId]);

  const fetchCourse = async () => {
    try {
      const { data, error } = await supabase
        .from("courses")
        .select(`
          *,
          instructor:profiles!instructor_id(display_name),
          categories:course_category_mappings(
            course_categories(name)
          )
        `)
        .eq("id", courseId)
        .single();

      if (error) throw error;
      
      // Transform the data to flatten categories
      const transformedData = {
        ...data,
        instructor: data.instructor,
        categories: data.categories?.map((cat: any) => ({
          name: cat.course_categories?.name || ""
        })) || []
      };

      setCourse(transformedData);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to fetch course: " + error.message,
        variant: "destructive",
      });
      navigate("/courses");
    }
  };

  const fetchSectionsAndLessons = async () => {
    try {
      // Fetch sections
      const { data: sectionsData, error: sectionsError } = await supabase
        .from('course_sections')
        .select('*')
        .eq('course_id', courseId)
        .order('position');

      if (sectionsError) throw sectionsError;
      setSections(sectionsData || []);

      // Fetch lessons
      const { data: lessonsData, error: lessonsError } = await supabase
        .from('lessons')
        .select('*')
        .eq('course_id', courseId)
        .order('position');

      if (lessonsError) throw lessonsError;
      setLessons(lessonsData || []);
    } catch (error: any) {
      console.error('Error fetching sections and lessons:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const checkEnrollment = async () => {
    if (!user || !courseId) return;

    try {
      const { data, error } = await supabase
        .from('enrollments')
        .select('id')
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .maybeSingle();

      if (error) {
        console.error('Error checking enrollment:', error);
        return;
      }

      setIsEnrolled(!!data);
    } catch (error) {
      console.error('Error checking enrollment:', error);
    }
  };

  const handleEnroll = async () => {
    if (!user || !courseId || !course) return;

    if (isEnrolled) {
      navigate(`/learn/${courseId}`);
      return;
    }

    setIsEnrolling(true);
    
    try {
      if ((course.price || 0) > 0) {
        const { data, error } = await supabase.functions.invoke('create-payment', {
          body: { courseId }
        });
        if (error) throw error;
        if (data?.url) {
          // Open Stripe Checkout in a new tab as recommended
          window.open(data.url, '_blank');
        } else {
          throw new Error('Failed to create checkout session');
        }
      } else {
        // Free course: enroll immediately
        const { error } = await supabase
          .from('enrollments')
          .insert({
            user_id: user.id,
            course_id: courseId,
            status: 'active'
          });

        if (error) {
          toast({
            title: "Enrollment failed",
            description: error.message,
            variant: "destructive",
          });
          return;
        }

        setIsEnrolled(true);
        toast({
          title: "Enrolled successfully!",
          description: `You are now enrolled in ${course.title}`,
        });
        navigate(`/learn/${courseId}`);
      }
    } catch (error: any) {
      console.error('Error starting enrollment/payment:', error);
      toast({
        title: 'Error',
        description: error.message || 'Could not start checkout',
        variant: 'destructive',
      });
    } finally {
      setIsEnrolling(false);
    }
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

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (hours > 0) {
      return `${hours}h ${remainingMinutes}m`;
    }
    return `${remainingMinutes}m`;
  };

  // Calculate actual totals from lessons data
  const actualTotalLessons = lessons.length;
  const actualTotalDuration = lessons.reduce((total, lesson) => total + (lesson.duration_minutes || 0), 0);
  const previewLessons = lessons.filter(lesson => lesson.is_preview).length;

  const canEdit = user?.id === course?.instructor_id;

  if (loading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-xl text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user || !course) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate("/courses")}>
              ← Back to Courses
            </Button>
            <h1 className="text-xl font-semibold">Course Details</h1>
          </div>
          {canEdit && (
            <Button onClick={() => navigate(`/courses/${courseId}/edit`)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Course
            </Button>
          )}
        </div>
      </header>

      <main className="container py-8 max-w-4xl">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-2xl mb-2">{course.title}</CardTitle>
                    {course.subtitle && (
                      <CardDescription className="text-lg">
                        {course.subtitle}
                      </CardDescription>
                    )}
                    <div className="flex items-center gap-2 mt-3">
                      <span className="text-sm text-muted-foreground">
                        by {course.instructor?.display_name || "Unknown"}
                      </span>
                      <Badge variant={course.status === 'published' ? 'default' : 'secondary'}>
                        {course.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardHeader>
              
              {course.description && (
                <CardContent>
                  <h3 className="font-semibold mb-2">Description</h3>
                  <p className="text-muted-foreground whitespace-pre-wrap">
                    {course.description}
                  </p>
                </CardContent>
              )}
            </Card>

            {/* Course Stats */}
            <Card>
              <CardHeader>
                <CardTitle>Course Information</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{actualTotalLessons || course.total_lessons || 0} lessons</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">
                      {formatDuration(actualTotalDuration || course.total_duration_minutes || 0)} total
                    </span>
                  </div>
                  {course.level && (
                    <div className="flex items-center gap-2">
                      <Star className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm capitalize">{course.level} level</span>
                    </div>
                  )}
                  {previewLessons > 0 && (
                    <div className="flex items-center gap-2">
                      <Play className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{previewLessons} free preview{previewLessons > 1 ? 's' : ''}</span>
                    </div>
                  )}
                </div>
                {course.price > 0 && (
                  <div className="mt-4 p-4 bg-muted/30 rounded-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Price</span>
                      <div className="flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                        <span className="text-lg font-semibold">${course.price}</span>
                        <span className="text-sm text-muted-foreground">{course.currency}</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Course Curriculum */}
            {sections.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Course Curriculum</CardTitle>
                  <CardDescription>
                    {sections.length} section{sections.length > 1 ? 's' : ''} • {actualTotalLessons} lesson{actualTotalLessons !== 1 ? 's' : ''} • {formatDuration(actualTotalDuration)} total length
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {sections.map((section) => {
                    const sectionLessons = lessons.filter(l => l.section_id === section.id);
                    const sectionDuration = sectionLessons.reduce((total, lesson) => total + (lesson.duration_minutes || 0), 0);
                    
                    return (
                      <div key={section.id} className="border rounded-lg overflow-hidden">
                        <div className="p-4 bg-muted/30">
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium">{section.title}</h4>
                            <div className="text-sm text-muted-foreground">
                              {sectionLessons.length} lesson{sectionLessons.length !== 1 ? 's' : ''} • {formatDuration(sectionDuration)}
                            </div>
                          </div>
                          {section.description && (
                            <p className="text-sm text-muted-foreground mt-1">{section.description}</p>
                          )}
                        </div>
                        <div className="divide-y">
                          {sectionLessons.map((lesson) => (
                            <div key={lesson.id} className="p-3 hover:bg-muted/20 transition-colors">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                  <div className="flex-shrink-0">
                                    {lesson.is_preview ? (
                                      <Play className="h-4 w-4 text-green-600" />
                                    ) : isEnrolled ? (
                                      getLessonIcon(lesson.type)
                                    ) : (
                                      <Lock className="h-4 w-4 text-muted-foreground" />
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium flex items-center gap-2">
                                      {lesson.title}
                                      {lesson.is_preview && (
                                        <Badge variant="secondary" className="text-xs">
                                          Free Preview
                                        </Badge>
                                      )}
                                    </p>
                                    <div className="flex items-center space-x-2 mt-1">
                                      <span className="text-xs text-muted-foreground capitalize">
                                        {lesson.type.replace('_', ' ')}
                                      </span>
                                      <span className="text-xs text-muted-foreground">•</span>
                                      <span className="text-xs text-muted-foreground">
                                        {lesson.duration_minutes || 0} min
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                {lesson.is_preview && (
                                  <Button size="sm" variant="ghost" className="text-xs">
                                    Preview
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* What You'll Learn */}
            <Card>
              <CardHeader>
                <CardTitle>What You'll Learn</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span className="text-sm">Master the fundamentals and advanced concepts</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span className="text-sm">Build real-world projects to reinforce learning</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span className="text-sm">Gain practical skills applicable to your career</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span className="text-sm">Access to course materials and resources</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Thumbnail */}
            <Card>
              <CardContent className="p-0">
                <div className="aspect-video bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center rounded-t-lg">
                  {course.thumbnail_url ? (
                    <img 
                      src={course.thumbnail_url} 
                      alt={course.title}
                      className="w-full h-full object-cover rounded-t-lg"
                    />
                  ) : (
                    <BookOpen className="h-12 w-12 text-muted-foreground" />
                  )}
                </div>
                <div className="p-6">
                  <div className="space-y-4">
                    {/* Price Display */}
                    <div className="text-center space-y-2">
                      {course.price > 0 ? (
                        <div>
                          <div className="text-3xl font-bold">${course.price}</div>
                          <div className="text-sm text-muted-foreground">{course.currency} • One-time payment</div>
                        </div>
                      ) : (
                        <div>
                          <div className="text-3xl font-bold text-green-600">Free</div>
                          <div className="text-sm text-muted-foreground">No cost • Full access</div>
                        </div>
                      )}
                    </div>

                    {/* Course Features */}
                    <div className="space-y-3 py-4 border-y">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Total Lessons</span>
                        <span className="font-medium">{actualTotalLessons || course.total_lessons || 0}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Total Duration</span>
                        <span className="font-medium">{formatDuration(actualTotalDuration || course.total_duration_minutes || 0)}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Level</span>
                        <span className="font-medium capitalize">{course.level || 'All levels'}</span>
                      </div>
                      {previewLessons > 0 && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Free Previews</span>
                          <span className="font-medium text-green-600">{previewLessons}</span>
                        </div>
                      )}
                    </div>

                    {/* Enroll Button */}
                    <Button 
                      className="w-full" 
                      size="lg" 
                      onClick={handleEnroll} 
                      disabled={isEnrolling}
                    >
                      {isEnrolling ? "Enrolling..." : isEnrolled ? "Continue Learning" : course.price > 0 ? `Enroll Now - $${course.price}` : "Enroll Free"}
                    </Button>

                    {/* Money Back Guarantee */}
                    {course.price > 0 && (
                      <div className="text-center text-xs text-muted-foreground">
                        30-day money-back guarantee
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Categories */}
            {course.categories.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Categories</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {course.categories.map((category, index) => (
                      <Badge key={index} variant="outline">
                        {category.name}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Course Status */}
            {canEdit && (
              <Card>
                <CardHeader>
                  <CardTitle>Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Status:</span>
                      <Badge variant={course.status === 'published' ? 'default' : 'secondary'}>
                        {course.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Visibility:</span>
                      <span className="text-sm text-muted-foreground">
                        {course.status === 'published' ? 'Public' : 'Private'}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}