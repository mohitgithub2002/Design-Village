import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/use-auth";
import { AppLayout } from "@/components/AppLayout";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Courses from "./pages/Courses";
import CreateCourse from "./pages/CreateCourse";
import EditCourse from "./pages/EditCourse";
import ViewCourse from "./pages/ViewCourse";
import CourseContent from "./pages/CourseContent";
import LearnCourse from "./pages/LearnCourse";
import CourseCatalog from "./pages/CourseCatalog";
import NotFound from "./pages/NotFound";
import PaymentSuccess from "./pages/PaymentSuccess";
import Profile from "./pages/Profile";
import Analytics from "./pages/Analytics";
import Students from "./pages/Students";

const queryClient = new QueryClient();

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
              <Routes>
                <Route path="/auth" element={<Auth />} />
                <Route path="/*" element={
                  <AppLayout>
                    <Routes>
                      <Route path="/" element={<Index />} />
                      <Route path="/catalog" element={<CourseCatalog />} />
                      <Route path="/courses" element={<Courses />} />
                      <Route path="/courses/create" element={<CreateCourse />} />
                      <Route path="/courses/:courseId/edit" element={<EditCourse />} />
                      <Route path="/courses/:courseId/content" element={<CourseContent />} />
                      <Route path="/learn/:courseId" element={<LearnCourse />} />
                      <Route path="/courses/:courseId" element={<ViewCourse />} />
                      <Route path="/payment-success" element={<PaymentSuccess />} />
                      <Route path="/profile" element={<Profile />} />
                      <Route path="/analytics" element={<Analytics />} />
                      <Route path="/students" element={<Students />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </AppLayout>
                } />
              </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;