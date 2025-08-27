import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { 
  Users, 
  BookOpen, 
  TrendingUp, 
  Clock,
  GraduationCap
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface StudentEnrollment {
  id: string;
  user_id: string;
  course_id: string;
  progress_percentage: number;
  enrolled_at: string;
  last_accessed_at: string;
  course: {
    id: string;
    title: string;
    total_lessons: number;
  };
  profile: {
    display_name: string;
    avatar_url: string;
  };
}

export default function Students() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalStudents: 0,
    activeStudents: 0,
    avgProgress: 0,
    completedCourses: 0
  });

  useEffect(() => {
    async function fetchStudents() {
      if (!user || profile?.role !== 'instructor') {
        setIsLoading(false);
        return;
      }

      try {
        // Fetch enrollments for instructor's courses
        const { data: enrollmentsData, error } = await supabase
          .from('enrollments')
          .select(`
            id,
            user_id,
            course_id,
            progress_percentage,
            enrolled_at,
            last_accessed_at,
            courses!inner(
              id,
              title,
              total_lessons
            )
          `)
          .eq('courses.instructor_id', user.id);

        if (error) throw error;

        // Get unique user IDs and fetch their profiles
        const userIds = [...new Set(enrollmentsData?.map(e => e.user_id) || [])];
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('user_id, display_name, avatar_url')
          .in('user_id', userIds);

        // Combine data
        const profilesMap = new Map(profilesData?.map(p => [p.user_id, p]) || []);
        
        const processedEnrollments = enrollmentsData?.map(enrollment => ({
          ...enrollment,
          course: enrollment.courses,
          profile: profilesMap.get(enrollment.user_id) || { display_name: 'Unknown', avatar_url: null }
        })) || [];

        setEnrollments(processedEnrollments as StudentEnrollment[]);

        // Calculate stats
        const totalStudents = new Set(processedEnrollments.map(e => e.user_id)).size;
        const recentlyActive = processedEnrollments.filter(e => {
          const lastAccessed = new Date(e.last_accessed_at);
          const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
          return lastAccessed > weekAgo;
        });
        const activeStudents = new Set(recentlyActive.map(e => e.user_id)).size;
        
        const avgProgress = processedEnrollments.length > 0 
          ? processedEnrollments.reduce((sum, e) => sum + (e.progress_percentage || 0), 0) / processedEnrollments.length 
          : 0;
        
        const completedCourses = processedEnrollments.filter(e => e.progress_percentage === 100).length;

        setStats({
          totalStudents,
          activeStudents,
          avgProgress: Math.round(avgProgress),
          completedCourses
        });

      } catch (error) {
        console.error('Error fetching students:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchStudents();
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
          <p className="text-muted-foreground">Student data is only available for instructors.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container py-8">
        <div className="text-center">
          <p className="text-muted-foreground">Loading students...</p>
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
              <Users className="h-8 w-8" />
              My Students
            </h1>
            <p className="text-muted-foreground mt-2">
              Track student progress and engagement across your courses
            </p>
          </div>
        </div>

        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalStudents}</div>
              <p className="text-xs text-muted-foreground">
                Enrolled in your courses
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Students</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.activeStudents}</div>
              <p className="text-xs text-muted-foreground">
                Active in the last 7 days
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Progress</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.avgProgress}%</div>
              <p className="text-xs text-muted-foreground">
                Across all enrollments
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <GraduationCap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.completedCourses}</div>
              <p className="text-xs text-muted-foreground">
                Course completions
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Student Enrollments */}
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Student Enrollments</h2>
          
          {enrollments.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Users className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Students Yet</h3>
                <p className="text-muted-foreground text-center">
                  Once students enroll in your courses, they'll appear here
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6">
              {enrollments.map((enrollment) => (
                <Card key={enrollment.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <Avatar>
                          <AvatarImage src={enrollment.profile.avatar_url || undefined} />
                          <AvatarFallback>
                            {enrollment.profile.display_name?.charAt(0) || 'S'}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <CardTitle className="text-lg">
                            {enrollment.profile.display_name || 'Student'}
                          </CardTitle>
                          <CardDescription className="flex items-center gap-2 mt-1">
                            <BookOpen className="h-4 w-4" />
                            {enrollment.course.title}
                          </CardDescription>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold">{enrollment.progress_percentage}%</div>
                        <div className="text-sm text-muted-foreground">progress</div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <TrendingUp className="h-4 w-4" />
                          Progress
                        </div>
                        <div className="space-y-1">
                          <Progress value={enrollment.progress_percentage} className="h-2" />
                          <div className="text-xs text-muted-foreground">
                            {enrollment.progress_percentage === 100 ? 'Completed' : 'In Progress'}
                          </div>
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <Clock className="h-4 w-4" />
                          Last Active
                        </div>
                        <div className="text-sm font-medium">
                          {new Date(enrollment.last_accessed_at).toLocaleDateString()}
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                          <GraduationCap className="h-4 w-4" />
                          Enrolled
                        </div>
                        <div className="text-sm font-medium">
                          {new Date(enrollment.enrolled_at).toLocaleDateString()}
                        </div>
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