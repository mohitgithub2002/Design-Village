import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BookOpen, GraduationCap, Users, BarChart3 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";

const Index = () => {
  const { user, loading, signOut } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const navigate = useNavigate();
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [suggestedCourses, setSuggestedCourses] = useState([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [isLoadingSuggested, setIsLoadingSuggested] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    async function fetchEnrolledCourses() {
      if (!user) {
        setIsLoadingCourses(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('enrollments')
          .select(`
            course_id,
            progress_percentage,
            courses!inner (
              id,
              title,
              subtitle,
              thumbnail_url,
              status,
              price,
              total_lessons,
              total_duration_minutes
            )
          `)
          .eq('user_id', user.id);

        if (error) {
          console.error('Error fetching enrolled courses:', error);
          return;
        }

        setEnrolledCourses(data || []);
      } catch (error) {
        console.error('Error fetching enrolled courses:', error);
      } finally {
        setIsLoadingCourses(false);
      }
    }

    async function fetchSuggestedCourses() {
      if (!user) {
        setIsLoadingSuggested(false);
        return;
      }

      try {
        // Get enrolled course IDs first
        const { data: enrolledData } = await supabase
          .from('enrollments')
          .select('course_id')
          .eq('user_id', user.id);

        const enrolledCourseIds = enrolledData?.map(e => e.course_id) || [];

        // Fetch published courses not enrolled in
        const query = supabase
          .from('courses')
          .select(`
            id,
            title,
            subtitle,
            thumbnail_url,
            price,
            total_lessons,
            total_duration_minutes,
            profiles!courses_instructor_id_fkey (
              display_name
            )
          `)
          .eq('status', 'published')
          .limit(6);

        if (enrolledCourseIds.length > 0) {
          query.not('id', 'in', `(${enrolledCourseIds.join(',')})`);
        }

        const { data, error } = await query;

        if (error) {
          console.error('Error fetching suggested courses:', error);
          return;
        }

        setSuggestedCourses(data || []);
      } catch (error) {
        console.error('Error fetching suggested courses:', error);
      } finally {
        setIsLoadingSuggested(false);
      }
    }

    if (user && profile?.role === 'learner') {
      fetchEnrolledCourses();
      fetchSuggestedCourses();
    }
  }, [user, profile]);

  if (loading || profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-xl text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return null; // Redirecting to auth
  }

  const isInstructor = profile.role === 'instructor';
  const isLearner = profile.role === 'learner';

  return (
    <div className="container py-8">
      <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold mb-4">
              {isInstructor ? 'Instructor Dashboard' : 'Learning Dashboard'}
            </h2>
            <p className="text-xl text-muted-foreground">
              {isInstructor 
                ? 'Manage your courses and track student progress' 
                : 'Continue your learning journey'
              }
            </p>
          </div>

          {isInstructor ? (
            // Instructor Dashboard
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate("/catalog")}>
                <BookOpen className="h-8 w-8 mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Browse Courses</h3>
                <p className="text-sm text-muted-foreground">Discover available courses</p>
              </Card>
              
              <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate("/courses")}>
                <GraduationCap className="h-8 w-8 mb-3 text-primary" />
                <h3 className="font-semibold mb-2">My Courses</h3>
                <p className="text-sm text-muted-foreground">Create and manage your courses</p>
              </Card>
              
              <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer">
                <BarChart3 className="h-8 w-8 mb-3 text-primary" />
                <h3 className="font-semibold mb-2">Analytics</h3>
                <p className="text-sm text-muted-foreground">Track learning progress and engagement</p>
              </Card>
            </div>
          ) : (
            // Learner Dashboard
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate("/catalog")}>
                  <BookOpen className="h-8 w-8 mb-3 text-primary" />
                  <h3 className="font-semibold mb-2">Browse Courses</h3>
                  <p className="text-sm text-muted-foreground">Discover and enroll in available courses</p>
                </Card>
                
                <Card className="p-6">
                  <Users className="h-8 w-8 mb-3 text-primary" />
                  <h3 className="font-semibold mb-2">My Progress</h3>
                  <p className="text-sm text-muted-foreground">Track your learning achievements</p>
                </Card>
              </div>

               {/* Suggested Courses Section */}
               <div>
                 <h3 className="text-2xl font-bold mb-4">Suggested Courses</h3>
                 {isLoadingSuggested ? (
                   <div className="text-center py-8">
                     <p className="text-muted-foreground">Loading suggested courses...</p>
                   </div>
                 ) : suggestedCourses.length > 0 ? (
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                     {suggestedCourses.map((course: any) => (
                       <Card key={course.id} className="p-4 hover:shadow-lg transition-shadow cursor-pointer" 
                             onClick={() => navigate(`/courses/${course.id}`)}>
                         <div className="aspect-video bg-muted rounded-md mb-3 flex items-center justify-center">
                           {course.thumbnail_url ? (
                             <img src={course.thumbnail_url} alt={course.title} className="w-full h-full object-cover rounded-md" />
                           ) : (
                             <BookOpen className="h-8 w-8 text-muted-foreground" />
                           )}
                         </div>
                         <h4 className="font-semibold mb-1">{course.title}</h4>
                         <p className="text-sm text-muted-foreground mb-2">{course.subtitle}</p>
                         <div className="flex justify-between items-center text-xs text-muted-foreground mb-2">
                           <span>{course.total_lessons} lessons</span>
                           <span>{course.total_duration_minutes} min</span>
                         </div>
                         <div className="flex justify-between items-center">
                           <span className="font-semibold text-primary">${course.price}</span>
                           <span className="text-xs text-muted-foreground">
                             by {course.profiles?.display_name || 'Instructor'}
                           </span>
                         </div>
                       </Card>
                     ))}
                   </div>
                 ) : (
                   <Card className="p-8 text-center">
                     <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                     <h4 className="font-semibold mb-2">No courses available</h4>
                     <p className="text-sm text-muted-foreground">Check back later for new courses</p>
                   </Card>
                 )}
               </div>

               {/* Enrolled Courses Section */}
               <div>
                 <h3 className="text-2xl font-bold mb-4">My Enrolled Courses</h3>
                 {isLoadingCourses ? (
                   <div className="text-center py-8">
                     <p className="text-muted-foreground">Loading your courses...</p>
                   </div>
                 ) : enrolledCourses.length > 0 ? (
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {enrolledCourses.map((enrollment: any) => (
                        <Card key={enrollment.course_id} className="p-4 hover:shadow-lg transition-shadow cursor-pointer" 
                              onClick={() => navigate(`/learn/${enrollment.course_id}`)}>
                          <div className="aspect-video bg-muted rounded-md mb-3 flex items-center justify-center">
                            {enrollment.courses.thumbnail_url ? (
                              <img src={enrollment.courses.thumbnail_url} alt={enrollment.courses.title} className="w-full h-full object-cover rounded-md" />
                            ) : (
                              <GraduationCap className="h-8 w-8 text-muted-foreground" />
                            )}
                          </div>
                          <h4 className="font-semibold mb-1">{enrollment.courses.title}</h4>
                          <p className="text-sm text-muted-foreground mb-2">{enrollment.courses.subtitle}</p>
                          <div className="flex justify-between items-center text-xs text-muted-foreground mb-2">
                            <span>{enrollment.courses.total_lessons} lessons</span>
                            <span>{enrollment.courses.total_duration_minutes} min</span>
                          </div>
                          <div className="w-full bg-secondary rounded-full h-2">
                            <div 
                              className="bg-primary h-2 rounded-full transition-all" 
                              style={{ width: `${enrollment.progress_percentage || 0}%` }}
                            ></div>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            {enrollment.progress_percentage || 0}% Complete
                          </p>
                        </Card>
                      ))}
                   </div>
                 ) : (
                   <Card className="p-8 text-center">
                     <GraduationCap className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                     <h4 className="font-semibold mb-2">No courses enrolled yet</h4>
                     <p className="text-sm text-muted-foreground mb-4">
                       Start your learning journey by browsing available courses
                     </p>
                     <Button onClick={() => navigate("/catalog")}>Browse Courses</Button>
                   </Card>
                 )}
               </div>
            </div>
          )}
        </div>
    </div>
  );
};

export default Index;
