import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Course {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  level: string;
  price: number;
  status: string;
  instructor_id: string;
}

interface Category {
  id: string;
  name: string;
  slug: string;
}

export default function EditCourse() {
  const { courseId } = useParams();
  const { user, loading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [course, setCourse] = useState<Course | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    subtitle: "",
    description: "",
    level: "",
    price: "",
    status: "",
    category: "",
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
      return;
    }
    
    if (profile && profile.role !== 'instructor') {
      navigate("/");
      return;
    }

    if (user && courseId) {
      fetchCourse();
      fetchCategories();
    }
  }, [user, profile, loading, navigate, courseId]);

  const fetchCourse = async () => {
    try {
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("id", courseId)
        .eq("instructor_id", user?.id)
        .single();

      if (error) throw error;
      
      setCourse(data);
      setFormData({
        title: data.title || "",
        subtitle: data.subtitle || "",
        description: data.description || "",
        level: data.level || "",
        price: data.price?.toString() || "",
        status: data.status || "",
        category: "",
      });

      // Fetch current category
      const { data: categoryData } = await supabase
        .from("course_category_mappings")
        .select("category_id")
        .eq("course_id", courseId)
        .single();

      if (categoryData) {
        setFormData(prev => ({ ...prev, category: categoryData.category_id }));
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to fetch course: " + error.message,
        variant: "destructive",
      });
      navigate("/courses");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from("course_categories")
        .select("*")
        .order("name");

      if (error) throw error;
      setCategories(data || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to fetch categories: " + error.message,
        variant: "destructive",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Update the course
      const { error: courseError } = await supabase
        .from("courses")
        .update({
          title: formData.title,
          subtitle: formData.subtitle,
          description: formData.description,
          level: formData.level,
          price: formData.price ? parseFloat(formData.price) : 0,
          status: formData.status,
        })
        .eq("id", courseId)
        .eq("instructor_id", user?.id);

      if (courseError) throw courseError;

      // Update category mapping if changed
      if (formData.category) {
        // Remove existing mapping
        await supabase
          .from("course_category_mappings")
          .delete()
          .eq("course_id", courseId);

        // Add new mapping
        const { error: mappingError } = await supabase
          .from("course_category_mappings")
          .insert({
            course_id: courseId,
            category_id: formData.category,
          });

        if (mappingError) {
          console.warn("Failed to update category mapping:", mappingError);
        }
      }

      toast({
        title: "Success",
        description: "Course updated successfully!",
      });

      navigate("/courses");
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to update course: " + error.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePublish = async () => {
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from("courses")
        .update({ status: "published" })
        .eq("id", courseId)
        .eq("instructor_id", user?.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Course published successfully!",
      });

      setFormData(prev => ({ ...prev, status: "published" }));
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to publish course: " + error.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading || profileLoading || isLoading) {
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
            <h1 className="text-xl font-semibold">Edit Course</h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={formData.status === 'published' ? 'default' : 'secondary'}>
              {formData.status}
            </Badge>
            <Button 
              variant="outline" 
              onClick={() => navigate(`/courses/${courseId}/content`)}
            >
              Manage Content
            </Button>
            {formData.status === 'draft' && (
              <Button onClick={handlePublish} disabled={isSubmitting}>
                Publish Course
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="container py-8 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle>Course Details</CardTitle>
            <CardDescription>
              Update your course information
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title">Course Title *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Enter course title"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="subtitle">Subtitle</Label>
                <Input
                  id="subtitle"
                  value={formData.subtitle}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                  placeholder="Short description of your course"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detailed description of what students will learn"
                  rows={4}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="level">Level</Label>
                  <Select value={formData.level} onValueChange={(value) => setFormData({ ...formData, level: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="price">Price (USD)</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-4">
                <Button type="button" variant="outline" onClick={() => navigate("/courses")}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}