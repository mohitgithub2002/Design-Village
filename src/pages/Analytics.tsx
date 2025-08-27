import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  BarChart3, 
  Users, 
  BookOpen, 
  TrendingUp, 
  Eye, 
  Clock,
  DollarSign,
  Award
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface CourseAnalytics {
  id: string;
  title: string;
  status: string;
  price: number;
  total_lessons: number;
  total_enrollments: number;
  avg_progress: number;
  total_revenue: number;
  completion_rate: number;
}

export default function Analytics() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [courses, setCourses] = useState<CourseAnalytics[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalCourses: 0,
    totalStudents: 0,
    totalRevenue: 0,
    avgCompletionRate: 0
  });

  useEffect(() => {
    async function fetchAnalytics() {
      if (!user || profile?.role !== 'instructor') {
        setIsLoading(false);
        return;
      }

      try {
        // Fetch courses with enrollment data
        const { data: coursesData, error: coursesError } = await supabase
          .from('courses')
          .select(`
            id,
            title,
            status,
            price,
            total_lessons,
            enrollments(
              id,
              progress_percentage,
              user_id
            )
          `)
          .eq('instructor_id', user.id);

        if (coursesError) throw coursesError;

        // Process analytics data
        const analytics: CourseAnalytics[] = coursesData?.map(course => {
          const enrollments = course.enrollments || [];
          const totalEnrollments = enrollments.length;
          const avgProgress = enrollments.length > 0 
            ? enrollments.reduce((sum, e) => sum + (e.progress_percentage || 0), 0) / enrollments.length 
            : 0;
          const completedEnrollments = enrollments.filter(e => e.progress_percentage === 100).length;
          const completionRate = totalEnrollments > 0 ? (completedEnrollments / totalEnrollments) * 100 : 0;
          const totalRevenue = totalEnrollments * (course.price || 0);

          return {
            id: course.id,
            title: course.title,
            status: course.status,
            price: course.price || 0,
            total_lessons: course.total_lessons || 0,
            total_enrollments: totalEnrollments,
            avg_progress: Math.round(avgProgress),
            total_revenue: totalRevenue,
            completion_rate: Math.round(completionRate)
          };
        }) || [];

        setCourses(analytics);

        // Calculate overall stats
        const totalCourses = analytics.length;
        const totalStudents = analytics.reduce((sum, course) => sum + course.total_enrollments, 0);
        const totalRevenue = analytics.reduce((sum, course) => sum + course.total_revenue, 0);
        const avgCompletionRate = analytics.length > 0 
          ? analytics.reduce((sum, course) => sum + course.completion_rate, 0) / analytics.length 
          : 0;

        setStats({
          totalCourses,
          totalStudents,
          totalRevenue,
          avgCompletionRate: Math.round(avgCompletionRate)
        });

      } catch (error) {
        console.error('Error fetching analytics:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchAnalytics();
  }, [user, profile]);

  if (!user || !profile) {
    return (
      <div className="container py-8">
        <div className="text-center">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (profile.role !== 'instructor') {
    return (
      <div className="container py-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Access Denied</h1>
          <p className="text-muted-foreground">Analytics are only available for instructors.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container py-8">
        <div className="text-center">
          <p className="text-muted-foreground">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-8 max-w-7xl">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <BarChart3 className="h-8 w-8" />
              Course Analytics
            </h1>
            <p className="text-muted-foreground mt-2">
              Track performance and engagement for your courses
            </p>
          </div>
        </div>

        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Courses</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalCourses}</div>
              <p className="text-xs text-muted-foreground">
                Courses created by you
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalStudents}</div>
              <p className="text-xs text-muted-foreground">
                Enrolled across all courses
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${stats.totalRevenue.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">
                From course enrollments
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Completion</CardTitle>
              <Award className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.avgCompletionRate}%</div>
              <p className="text-xs text-muted-foreground">
                Course completion rate
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Course Analytics */}
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Course Performance</h2>
          
          {courses.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Courses Yet</h3>
                <p className="text-muted-foreground text-center">
                  Create your first course to start seeing analytics data
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6">
              {courses.map((course) => (
                <Card key={course.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">{course.title}</CardTitle>
                        <CardDescription className="flex items-center gap-2 mt-1">
                          <Badge variant={course.status === 'published' ? 'default' : 'secondary'}>
                            {course.status}
                          </Badge>
                          <span className="text-sm">${course.price}</span>
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold">{course.total_enrollments}</div>
                        <div className="text-sm text-muted-foreground">students</div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <BookOpen className="h-4 w-4" />
                          Lessons
                        </div>
                        <div className="text-lg font-semibold">{course.total_lessons}</div>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <TrendingUp className="h-4 w-4" />
                          Avg Progress
                        </div>
                        <div className="space-y-1">
                          <div className="text-lg font-semibold">{course.avg_progress}%</div>
                          <Progress value={course.avg_progress} className="h-2" />
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <Award className="h-4 w-4" />
                          Completion Rate
                        </div>
                        <div className="space-y-1">
                          <div className="text-lg font-semibold">{course.completion_rate}%</div>
                          <Progress value={course.completion_rate} className="h-2" />
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <DollarSign className="h-4 w-4" />
                          Revenue
                        </div>
                        <div className="text-lg font-semibold">${course.total_revenue.toFixed(2)}</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}