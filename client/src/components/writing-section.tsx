import { useState } from "react";
import { Writing } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertWritingSchema } from "@shared/schema";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { ThumbsUp, Loader2, Plus, FileEdit, Folder, Pencil, Trash } from "lucide-react"; 
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

interface WritingSectionProps {
  type?: string;
  cohortNumber?: number;
  isGeneral?: boolean;
  showVoting?: boolean;
}

export default function WritingSection({
  type = "discussion",
  cohortNumber,
  isGeneral = false,
  showVoting = false
}: WritingSectionProps) {
  const [open, setOpen] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch writings data
  const { data: writings = [], isLoading } = useQuery({
    queryKey: ["/api/writings", { cohort: cohortNumber, type }],
    enabled: !!user?.isApproved
  });

  const form = useForm({
    resolver: zodResolver(insertWritingSchema.pick({ title: true })),
    defaultValues: {
      title: "",
    },
  });

  const editForm = useForm({
    resolver: zodResolver(insertWritingSchema.pick({ title: true })),
    defaultValues: {
      title: "",
    },
  });

  const createWritingMutation = useMutation({
    mutationFn: async (data: any) => {
      try {
        const parentId = selectedFolder;
        console.log('Creating writing record with data:', {
          ...data,
          type,
          cohortNumber: isGeneral ? null : cohortNumber,
          isFolder: selectedFolder === null && type === "thematic",
          parentId
        });

        const res = await apiRequest(
          "POST",
          "/api/writings",
          {
            ...data,
            type,
            cohortNumber: isGeneral ? null : cohortNumber,
            isFolder: selectedFolder === null && type === "thematic",
            parentId
          }
        );

        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error || '작성에 실패했습니다.');
        }

        return await res.json();
      } catch (error: any) {
        console.error('Failed to create writing:', error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: ["/api/writings", { cohort: cohortNumber, type }]
      });
      setOpen(false);
      form.reset();
      toast({
        title: "성공",
        description: "문서가 생성되었습니다.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "작성 실패",
        description: error.message || "알 수 없는 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  });

  const editWritingMutation = useMutation({
    mutationFn: async ({ id, title }: { id: number; title: string }) => {
      try {
        const res = await apiRequest("PATCH", `/api/writings/${id}`, { title });
        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error || "수정에 실패했습니다.");
        }
        return await res.json();
      } catch (error: any) {
        console.error('Failed to edit writing:', error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: ["/api/writings", { cohort: cohortNumber, type }]
      });
      setIsEditDialogOpen(false);
      setEditingId(null);
      editForm.reset();
      toast({
        title: "성공",
        description: "수정되었습니다.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "수정 실패",
        description: error.message || "알 수 없는 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // Add delete mutation
  const deleteWritingMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/writings/${id}`);
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "삭제에 실패했습니다.");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: ["/api/writings", { cohort: cohortNumber, type }]
      });
      toast({
        title: "성공",
        description: "삭제되었습니다.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "삭제 실패",
        description: error.message || "알 수 없는 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  });

  function handleEdit(writing: Writing) {
    setEditingId(writing.id);
    editForm.reset({ title: writing.title });
    setIsEditDialogOpen(true);
  }

  function handleFileClick(writing: Writing) {
    if (!writing.isFolder && writing.googleFileId) {
      // Open in Google Docs editor
      const editUrl = writing.googleFileUrl || `https://docs.google.com/document/d/${writing.googleFileId}/edit?usp=drivesdk`;
      console.log('Opening document:', editUrl);
      window.open(editUrl, '_blank');
    } else if (writing.isFolder) {
      // Toggle folder expansion when folder is clicked
      setSelectedFolder(selectedFolder === writing.id ? null : writing.id);
    }
  }

  // Add delete handler
  async function handleDelete(writing: Writing) {
    if (confirm("정말로 삭제하시겠습니까?")) {
      await deleteWritingMutation.mutateAsync(writing.id);
    }
  }

  // Group writings by folder
  const groupedWritings = writings.reduce((acc: Record<string | "folders", Writing[]>, writing: Writing) => {
    if (writing.isFolder) {
      if (!acc.folders) acc.folders = [];
      acc.folders.push(writing);
    } else {
      const parentId = writing.parentId?.toString() || "root";
      if (!acc[parentId]) acc[parentId] = [];
      acc[parentId].push(writing);
    }
    return acc;
  }, {});

  // Update renderWritingCard function
  function renderWritingCard(writing: Writing) {
    return (
      <Card
        key={writing.id}
        className="cursor-pointer hover:bg-accent/50 transition-colors"
        onClick={() => handleFileClick(writing)}
      >
        <CardHeader>
          <div className="flex justify-between items-start">
            <CardTitle className="flex items-center gap-2 text-base">
              {writing.isFolder ? <Folder className="h-4 w-4" /> : <FileEdit className="h-4 w-4" />}
              {writing.title}
            </CardTitle>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  handleEdit(writing);
                }}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(writing);
                }}
              >
                <Trash className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">
          {type === "thematic" ? "월별 작성" : type === "discussion" ? "토론" : "월별 투표"}
        </h3>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              {selectedFolder === null && type === "thematic" ? "New Folder" : "New Writing"}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {selectedFolder === null && type === "thematic" ? "Create New Folder" : "Create New Writing"}
              </DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit((data) => createWritingMutation.mutate(data))} className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Enter title" />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={createWritingMutation.isPending} className="w-full">
                  {createWritingMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {selectedFolder === null && type === "thematic" ? "Create Folder" : "Create Document"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>이름 수정</DialogTitle>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit((data) => editingId && editWritingMutation.mutate({ id: editingId, title: data.title }))} className="space-y-4">
              <FormField
                control={editForm.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter new title" />
                    </FormControl>
                  </FormItem>
                )}
              />
              <Button type="submit" disabled={editWritingMutation.isPending} className="w-full">
                {editWritingMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Render folders first */}
      {type === "thematic" && groupedWritings.folders && (
        <div className="space-y-4">
          {groupedWritings.folders.map((folder: Writing) => (
            <div key={folder.id} className="space-y-2">
              <Button
                variant="ghost"
                className="w-full flex justify-between items-center hover:bg-accent/50"
                onClick={() => setSelectedFolder(selectedFolder === folder.id ? null : folder.id)}
              >
                <div className="flex items-center">
                  <Folder className="h-4 w-4 mr-2" />
                  {folder.title}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleEdit(folder);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              </Button>

              {selectedFolder === folder.id && (
                <div className="pl-6">
                  <div className="grid gap-4 md:grid-cols-2">
                    {(groupedWritings[folder.id.toString()] || []).map((writing: Writing) => renderWritingCard(writing))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Render root level writings */}
      <div className="grid gap-4 md:grid-cols-2">
        {(groupedWritings["root"] || []).map((writing: Writing) => renderWritingCard(writing))}
      </div>
    </div>
  );
}