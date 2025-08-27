import { 
  BookOpen, 
  GraduationCap, 
  BarChart3, 
  PlusCircle, 
  Users, 
  Settings,
  Home,
  Library
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useProfile } from "@/hooks/use-profile";

export function AppSidebar() {
  const { open } = useSidebar();
  const location = useLocation();
  const { profile } = useProfile();
  const currentPath = location.pathname;

  const isActive = (path: string) => currentPath === path;
  const getNavCls = ({ isActive }: { isActive: boolean }) =>
    isActive ? "bg-muted text-primary font-medium" : "hover:bg-muted/50";

  const isInstructor = profile?.role === 'instructor';

  // Navigation items for learners
  const learnerItems = [
    { title: "Dashboard", url: "/", icon: Home },
    { title: "Browse Courses", url: "/catalog", icon: Library },
  ];

  // Navigation items for instructors
  const instructorItems = [
    { title: "Dashboard", url: "/", icon: Home },
    { title: "My Courses", url: "/courses", icon: GraduationCap },
    { title: "Create Course", url: "/courses/create", icon: PlusCircle },
    { title: "Browse Courses", url: "/catalog", icon: Library },
    { title: "Analytics", url: "/analytics", icon: BarChart3 },
    { title: "Students", url: "/students", icon: Users },
  ];

  const navigationItems = isInstructor ? instructorItems : learnerItems;

  return (
    <Sidebar
      collapsible="icon"
    >
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs text-muted-foreground px-2 py-2">
            {open ? (isInstructor ? "INSTRUCTOR PANEL" : "LEARNING") : ""}
          </SidebarGroupLabel>
          
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink 
                      to={item.url} 
                      end={item.url === "/"} 
                      className={getNavCls}
                    >
                      <item.icon className="h-4 w-4" />
                      {open && <span className="ml-2">{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {open && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs text-muted-foreground px-2 py-2">
              ACCOUNT
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink to="/profile" className={getNavCls}>
                      <Settings className="h-4 w-4" />
                      <span className="ml-2">Profile</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
    </Sidebar>
  );
}