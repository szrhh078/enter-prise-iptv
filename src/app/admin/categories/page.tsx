"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getDocs, addDoc, doc, setDoc, deleteDoc, collection, orderBy, query } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { converter } from "@/lib/utils/firestore-converters";
import type { Category } from "@/lib/types/channel";
import { slugify } from "@/lib/m3u/deduplicate";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { toast } from "sonner";

export default function AdminCategoriesPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");

  const { data: cats = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const q = query(collection(getDb(), "categories").withConverter(converter<Category>()), orderBy("order"));
      const s = await getDocs(q);
      return s.docs.map((d) => d.data());
    },
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const slug = slugify(name);
      const now = Date.now();
      await setDoc(doc(getDb(), "categories", slug), {
        id: slug, name, slug, order: cats.length, channelCount: 0, createdAt: now, updatedAt: now,
      });
    },
    onSuccess: () => { setName(""); toast.success("Category added"); qc.invalidateQueries({ queryKey: ["categories"] }); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteDoc(doc(getDb(), "categories", id)),
    onSuccess: () => { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["categories"] }); },
  });

  return (
    <div className="space-y-6 max-w-lg">
      <h1 className="text-2xl font-bold font-[var(--font-display)]">Categories</h1>
      <div className="flex gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Sports" />
        <Button onClick={() => addMutation.mutate()} disabled={!name || addMutation.isPending}>
          <Plus className="h-4 w-4 mr-1" /> Add
        </Button>
      </div>
      <div className="space-y-2">
        {cats.map((cat) => (
          <Card key={cat.id}>
            <CardContent className="flex items-center gap-3 py-3">
              <GripVertical className="h-4 w-4 text-[var(--color-muted)]" />
              <span className="flex-1 text-sm font-medium">{cat.name}</span>
              <span className="text-xs text-[var(--color-muted)] font-mono">{cat.channelCount} ch</span>
              <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-[var(--color-danger)]"
                onClick={() => confirm(`Delete "${cat.name}"?`) && deleteMutation.mutate(cat.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
