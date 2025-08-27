import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Edit, Trash2, GripVertical, Video, FileText, Link as LinkIcon, Play } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Course {
  id: string;
  title: string;
  status: string;
  instructor_id: string;
}

interface Section {
  id: string;
  title: string;
  description: string;
  position: number;
  lessons: Lesson[];
}

interface Lesson {
  id: string;
  title: string;
  description: string;
  type: string;
  duration_minutes: number;
  position: number;
  is_preview: boolean;
  status: string;
  content_url: string;
}

export default function CourseContent() {
  const { courseId } = useParams();
  const { user, loading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [course, setCourse] = useState<Course | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSectionDialog, setShowSectionDialog] = useState(false);
  const [showLessonDialog, setShowLessonDialog] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string>("");

  const [sectionForm, setSectionForm] = useState({
    title: "",
    description: "",
  });

  const [lessonForm, setLessonForm] = useState({
    title: "",
    description: "",
    type: "video",
    duration_minutes: "",
    content_url: "",
    is_preview: false,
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
      fetchSections();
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
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to fetch course: " + error.message,
        variant: "destructive",
      });
      navigate("/courses");
    }
  };

  const fetchSections = async () => {
    try {
      const { data: sectionsData, error: sectionsError } = await supabase
        .from("course_sections")
        .select("*")
        .eq("course_id", courseId)
        .order("position");

      if (sectionsError) throw sectionsError;

      const { data: lessonsData, error: lessonsError } = await supabase
        .from("lessons")
        .select("*")
        .eq("course_id", courseId)
        .order("position");

      if (lessonsError) throw lessonsError;

      const sectionsWithLessons = sectionsData?.map(section => ({
        ...section,
        lessons: lessonsData?.filter(lesson => lesson.section_id === section.id) || []
      })) || [];

      setSections(sectionsWithLessons);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to fetch content: " + error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingSection) {
        const { error } = await supabase
          .from("course_sections")
          .update({
            title: sectionForm.title,
            description: sectionForm.description,
          })
          .eq("id", editingSection.id);

        if (error) throw error;
        toast({ title: "Success", description: "Section updated successfully!" });
      } else {
        const { error } = await supabase
          .from("course_sections")
          .insert({
            course_id: courseId,
            title: sectionForm.title,
            description: sectionForm.description,
            position: sections.length,
          });

        if (error) throw error;
        toast({ title: "Success", description: "Section created successfully!" });
      }

      setShowSectionDialog(false);
      setSectionForm({ title: "", description: "" });
      setEditingSection(null);
      fetchSections();
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to save section: " + error.message,
        variant: "destructive",
      });
    }
  };

  const handleLessonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const sectionLessons = sections.find(s => s.id === selectedSectionId)?.lessons || [];
      
      if (editingLesson) {
        const { error } = await supabase
          .from("lessons")
          .update({
            title: lessonForm.title,
            description: lessonForm.description,
            type: lessonForm.type,
            duration_minutes: lessonForm.duration_minutes ? parseInt(lessonForm.duration_minutes) : 0,
            content_url: lessonForm.content_url,
            is_preview: lessonForm.is_preview,
          })
          .eq("id", editingLesson.id);

        if (error) throw error;
        toast({ title: "Success", description: "Lesson updated successfully!" });
      } else {
        const { error } = await supabase
          .from("lessons")
          .insert({
            course_id: courseId,
            section_id: selectedSectionId,
            title: lessonForm.title,
            description: lessonForm.description,
            type: lessonForm.type,
            duration_minutes: lessonForm.duration_minutes ? parseInt(lessonForm.duration_minutes) : 0,
            content_url: lessonForm.content_url,
            is_preview: lessonForm.is_preview,
            position: sectionLessons.length,
          });

        if (error) throw error;
        toast({ title: "Success", description: "Lesson created successfully!" });
      }

      setShowLessonDialog(false);
      setLessonForm({
        title: "",
        description: "",
        type: "video",
        duration_minutes: "",
        content_url: "",
        is_preview: false,
      });
      setEditingLesson(null);
      setSelectedSectionId("");
      fetchSections();
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to save lesson: " + error.message,
        variant: "destructive",
      });
    }
  };

  const openSectionDialog = (section?: Section) => {
    if (section) {
      setEditingSection(section);
      setSectionForm({
        title: section.title,
        description: section.description,
      });
    } else {
      setEditingSection(null);
      setSectionForm({ title: "", description: "" });
    }
    setShowSectionDialog(true);
  };

  const openLessonDialog = (sectionId: string, lesson?: Lesson) => {
    setSelectedSectionId(sectionId);
    
    if (lesson) {
      setEditingLesson(lesson);
      setLessonForm({
        title: lesson.title,
        description: lesson.description,
        type: lesson.type,
        duration_minutes: lesson.duration_minutes.toString(),
        content_url: lesson.content_url || "",
        is_preview: lesson.is_preview,
      });
    } else {
      setEditingLesson(null);
      setLessonForm({
        title: "",
        description: "",
        type: "video",
        duration_minutes: "",
        content_url: "",
        is_preview: false,
      });
    }
    setShowLessonDialog(true);
  };

  const getLessonIcon = (type: string) => {
    switch (type) {
      case "video": return <Video className="h-4 w-4" />;
      case "document": return <FileText className="h-4 w-4" />;
      case "link": return <LinkIcon className="h-4 w-4" />;
      default: return <Play className="h-4 w-4" />;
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
            <Button variant="ghost" onClick={() => navigate(`/courses/${courseId}`)}>
              ← Back to Course
            </Button>
            <div>
              <h1 className="text-xl font-semibold">Course Content</h1>
              <p className="text-sm text-muted-foreground">{course.title}</p>
            </div>
          </div>
          <Button onClick={() => openSectionDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            Add Section
          </Button>
        </div>
      </header>

      <main className="container py-8 max-w-4xl">
        {sections.length === 0 ? (
          <div className="text-center py-12">
            <div className="h-16 w-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Plus className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-2xl font-bold mb-2">No content yet</h2>
            <p className="text-muted-foreground mb-6">
              Start building your course by adding sections and lessons
            </p>
            <Button onClick={() => openSectionDialog()}>
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Section
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {sections.map((section, sectionIndex) => (
              <Card key={section.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <GripVertical className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <CardTitle>
                          Section {sectionIndex + 1}: {section.title}
                        </CardTitle>
                        {section.description && (
                          <CardDescription>{section.description}</CardDescription>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">
                        {section.lessons.length} lesson{section.lessons.length !== 1 ? 's' : ''}
                      </Badge>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openLessonDialog(section.id)}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Add Lesson
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openSectionDialog(section)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                
                {section.lessons.length > 0 && (
                  <CardContent>
                    <div className="space-y-2">
                      {section.lessons.map((lesson, lessonIndex) => (
                        <div
                          key={lesson.id}
                          className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"
                        >
                          <div className="flex items-center gap-3">
                            <GripVertical className="h-4 w-4 text-muted-foreground" />
                            {getLessonIcon(lesson.type)}
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-medium">
                                  {lessonIndex + 1}. {lesson.title}
                                </span>
                                {lesson.is_preview && (
                                  <Badge variant="outline" className="text-xs">
                                    Preview
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <span className="capitalize">{lesson.type}</span>
                                {lesson.duration_minutes > 0 && (
                                  <>
                                    <span>•</span>
                                    <span>{lesson.duration_minutes} min</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openLessonDialog(section.id, lesson)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}

        {/* Section Dialog */}
        <Dialog open={showSectionDialog} onOpenChange={setShowSectionDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingSection ? "Edit Section" : "Add New Section"}
              </DialogTitle>
              <DialogDescription>
                Organize your course content into logical sections
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSectionSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="section-title">Section Title *</Label>
                <Input
                  id="section-title"
                  value={sectionForm.title}
                  onChange={(e) => setSectionForm({ ...sectionForm, title: e.target.value })}
                  placeholder="Enter section title"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="section-description">Description</Label>
                <Textarea
                  id="section-description"
                  value={sectionForm.description}
                  onChange={(e) => setSectionForm({ ...sectionForm, description: e.target.value })}
                  placeholder="Brief description of this section"
                  rows={3}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowSectionDialog(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {editingSection ? "Update Section" : "Add Section"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Lesson Dialog */}
        <Dialog open={showLessonDialog} onOpenChange={setShowLessonDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingLesson ? "Edit Lesson" : "Add New Lesson"}
              </DialogTitle>
              <DialogDescription>
                Add content to your course section
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleLessonSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="lesson-title">Lesson Title *</Label>
                  <Input
                    id="lesson-title"
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                    placeholder="Enter lesson title"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lesson-type">Type</Label>
                  <Select
                    value={lessonForm.type}
                    onValueChange={(value) => setLessonForm({ ...lessonForm, type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="video">Video</SelectItem>
                      <SelectItem value="document">Document</SelectItem>
                      <SelectItem value="quiz">Quiz</SelectItem>
                      <SelectItem value="assignment">Assignment</SelectItem>
                      <SelectItem value="link">External Link</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="lesson-description">Description</Label>
                <Textarea
                  id="lesson-description"
                  value={lessonForm.description}
                  onChange={(e) => setLessonForm({ ...lessonForm, description: e.target.value })}
                  placeholder="What will students learn in this lesson?"
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="lesson-duration">Duration (minutes)</Label>
                  <Input
                    id="lesson-duration"
                    type="number"
                    min="0"
                    value={lessonForm.duration_minutes}
                    onChange={(e) => setLessonForm({ ...lessonForm, duration_minutes: e.target.value })}
                    placeholder="0"
                  />
                </div>
                <div className="flex items-center space-x-2 pt-6">
                  <input
                    type="checkbox"
                    id="lesson-preview"
                    checked={lessonForm.is_preview}
                    onChange={(e) => setLessonForm({ ...lessonForm, is_preview: e.target.checked })}
                    className="rounded"
                  />
                  <Label htmlFor="lesson-preview">Free preview</Label>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="lesson-content">Content URL</Label>
                <Input
                  id="lesson-content"
                  value={lessonForm.content_url}
                  onChange={(e) => setLessonForm({ ...lessonForm, content_url: e.target.value })}
                  placeholder="Video URL, document link, etc."
                />
              </div>

              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowLessonDialog(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {editingLesson ? "Update Lesson" : "Add Lesson"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}