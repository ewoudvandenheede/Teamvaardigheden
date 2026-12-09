import { Injectable, signal, computed, effect, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Task } from '../models/task.model';

@Injectable({
  providedIn: 'root',
})
export class TaskService {
  private readonly STORAGE_KEY = 'studyflow_tasks';
  private platformId = inject(PLATFORM_ID);

  // Let op: platformId moet boven tasksSignal staan omdat loadTasks() hem gebruikt
  private tasksSignal = signal<Task[]>(this.loadTasks());

  constructor() {
    effect(() => {
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.tasksSignal()));
      }
    });
  }

  public sortedTasks = computed(() => {
    return [...this.tasksSignal()].sort((a, b) => {
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });
  });

  private loadTasks(): Task[] {
    if (!isPlatformBrowser(this.platformId)) {
      return [];
    }

    const saved = localStorage.getItem(this.STORAGE_KEY);
    if (!saved) return [];

    return JSON.parse(saved).map((task: Task) => ({
      ...task,
      dueDate: new Date(task.dueDate),
    }));
  }

  addTask(taskData: Omit<Task, 'id' | 'completed'>): void {
    const newTask: Task = {
      ...taskData,
      id: crypto.randomUUID(),
      completed: false,
    };
    this.tasksSignal.update((tasks) => [...tasks, newTask]);
  }

  updateTask(updatedTask: Task): void {
    this.tasksSignal.update((tasks) =>
      tasks.map((t) => (t.id === updatedTask.id ? updatedTask : t)),
    );
  }

  toggleTaskCompletion(id: string): void {
    this.tasksSignal.update((tasks) =>
      tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
    );
  }

  deleteTask(id: string): void {
    this.tasksSignal.update((tasks) => tasks.filter((t) => t.id !== id));
  }
}
