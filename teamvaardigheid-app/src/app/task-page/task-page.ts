import { Component, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TaskService } from '../services/task';
import { Task } from '../models/task.model';

@Component({
  selector: 'app-task-page',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  templateUrl: './task-page.html',
  styleUrl: './task-page.css',
})
export class TaskPage {
  private taskService = inject(TaskService);

  // Gebruik de geordende lijst uit de service
  tasks = this.taskService.sortedTasks;

  // Formulier-state
  isEditing = false;
  editingTaskId: string | null = null;
  editingTaskCompleted = false;

  taskForm = {
    title: '',
    description: '',
    dueDate: '',
  };

  saveTask(): void {
    if (!this.taskForm.title || !this.taskForm.dueDate) return;

    if (this.isEditing && this.editingTaskId) {
      this.taskService.updateTask({
        id: this.editingTaskId,
        title: this.taskForm.title,
        description: this.taskForm.description,
        dueDate: new Date(this.taskForm.dueDate),
        completed: this.editingTaskCompleted,
      });
    } else {
      this.taskService.addTask({
        title: this.taskForm.title,
        description: this.taskForm.description,
        dueDate: new Date(this.taskForm.dueDate),
      });
    }

    this.resetForm();
  }

  editTask(task: Task): void {
    this.isEditing = true;
    this.editingTaskId = task.id;
    this.editingTaskCompleted = task.completed;
    this.taskForm = {
      title: task.title,
      description: task.description,
      dueDate: new Date(task.dueDate).toISOString().split('T')[0],
    };
  }

  deleteTask(id: string): void {
    this.taskService.deleteTask(id);
  }

  toggleTask(id: string): void {
    this.taskService.toggleTaskCompletion(id);
  }

  resetForm(): void {
    this.isEditing = false;
    this.editingTaskId = null;
    this.editingTaskCompleted = false;
    this.taskForm = { title: '', description: '', dueDate: '' };
  }

  getUrgencyClass(task: Task): string {
    if (task.completed) {
      return 'completed';
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const deadline = new Date(task.dueDate);
    deadline.setHours(0, 0, 0, 0);

    const diffTime = deadline.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 1) {
      return 'urgent-red';
    } else if (diffDays <= 3) {
      return 'urgent-orange';
    } else {
      return 'urgent-green';
    }
  }
}
