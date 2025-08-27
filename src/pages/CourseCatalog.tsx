import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Filter, BookOpen, Clock, Star, DollarSign } from "lucide-react";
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
  thumbnail_url: string;
  total_lessons: number;
  total_duration_minutes: number;
  instructor: {
    display_name: string;
  };
  categories: {
    name: string;
  }[];
}

export default function CourseCatalog() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
      return;
    }

    if (user) {
      fetchCourses();
    }
  }, [user, loading, navigate]);

  const fetchCourses = async () => {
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
        .eq("status", "published")
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      // Transform the data to flatten categories
      const transformedData = data?.map((course: any) => ({
        ...course,
        instructor: course.instructor,
        categories: course.categories?.map((cat: any) => ({
          name: cat.course_categories?.name || ""
        })) || []
      })) || [];

      setCourses(transformedData);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to fetch courses: " + error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredCourses = courses.filter(course =>
    course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    course.subtitle?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    course.instructor?.display_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-xl text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate("/")}>
              ← Dashboard
            </Button>
            <h1 className="text-xl font-semibold">Course Catalog</h1>
          </div>
        </div>
      </header>

      <main className="container py-8">
        {/* Search and Filters */}
        <div className="flex gap-4 mb-8">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search courses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button variant="outline">
            <Filter className="h-4 w-4 mr-2" />
            Filters
          </Button>
        </div>

        {filteredCourses.length === 0 ? (
          <div className="text-center py-12">
            <BookOpen className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-2xl font-bold mb-2">No courses found</h2>
            <p className="text-muted-foreground">
              {searchQuery ? "Try adjusting your search terms" : "No published courses available yet"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => (
              <Card key={course.id} className="hover:shadow-lg transition-shadow overflow-hidden">
                <div className="aspect-video bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center">
                  {course.thumbnail_url ? (
                    <img 
                      src={course.thumbnail_url} 
                      alt={course.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <BookOpen className="h-12 w-12 text-muted-foreground" />
                  )}
                </div>
                
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg line-clamp-2 mb-1">
                        {course.title}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground">
                        by {course.instructor?.display_name || "Unknown"}
                      </p>
                    </div>
                    {course.price > 0 && (
                      <Badge variant="secondary" className="ml-2">
                        <DollarSign className="h-3 w-3 mr-1" />
                        {course.price}
                      </Badge>
                    )}
                  </div>
                  
                  {course.subtitle && (
                    <CardDescription className="line-clamp-2">
                      {course.subtitle}
                    </CardDescription>
                  )}
                </CardHeader>

                <CardContent className="pt-0">
                  <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                    <div className="flex items-center gap-1">
                      <BookOpen className="h-4 w-4" />
                      {course.total_lessons} lessons
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      {Math.round(course.total_duration_minutes / 60)}h
                    </div>
                  </div>

                  {course.categories.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-4">
                      {course.categories.map((category, index) => (
                        <Badge key={index} variant="outline" className="text-xs">
                          {category.name}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {course.level && (
                    <Badge variant="secondary" className="mb-4 capitalize">
                      {course.level}
                    </Badge>
                  )}

                  <Button 
                    className="w-full"
                    onClick={() => navigate(`/courses/${course.id}`)}
                  >
                    {course.price > 0 ? `Enroll for $${course.price}` : "Enroll Free"}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}