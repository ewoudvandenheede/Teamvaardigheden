import { Component, OnDestroy, signal } from '@angular/core';

type TimerMode = 'normal' | 'pomodoro';
type PomodoroDuration = 25 | 50;
type StudyPhase = 'Studeren' | 'Korte pauze' | 'Lange pauze';

@Component({
    selector: 'app-timer-page',
    standalone: true,
    templateUrl: './timer-page.html',
    styleUrl: './timer-page.css',
})
export class TimerPage implements OnDestroy {
    readonly mode = signal<TimerMode>('normal');
    readonly pomodoroDuration = signal<PomodoroDuration>(25);
    readonly remainingSeconds = signal(0);
    readonly running = signal(false);
    readonly phase = signal<StudyPhase>('Studeren');
    readonly message = signal('');

    private intervalId?: number;
    private endTime = 0;
    private completedStudyBlocks = 0;
    private audioContext?: AudioContext;

    get clock(): string {
        const total = this.remainingSeconds();
        const minutes = Math.floor(total / 60);
        const seconds = total % 60;

        return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    selectMode(value: string): void {
        if (value !== 'normal' && value !== 'pomodoro') {
            return;
        }

        this.mode.set(value);
        this.end();
    }

    selectPomodoroDuration(value: string): void {
        if (value !== '25' && value !== '50') {
            return;
        }

        this.pomodoroDuration.set(value === '50' ? 50 : 25);
        this.end();
    }

    start(minutes: string, seconds: string): void {
        if (this.running()) return;

        let duration = this.pomodoroDuration() * 60;

        if (this.mode() === 'normal') {
            const min = Number(minutes);
            const sec = Number(seconds);
            duration = min * 60 + sec;

            if (
                !Number.isInteger(min) || min < 0 || min > 999 ||
                !Number.isInteger(sec) || sec < 0 || sec > 59 ||
                duration === 0
            ) {
                this.message.set('Vul een geldige tijd in van minstens 1 seconde.');
                return;
            }
        }

        if (typeof AudioContext !== 'undefined') {
            this.audioContext ??= new AudioContext();
            void this.audioContext.resume().catch(() => undefined);
        }

        this.message.set('');
        this.beginCountdown(duration);
    }

    end(): void {
        this.stopCountdown();
        this.completedStudyBlocks = 0;
        this.phase.set('Studeren');
        this.message.set('');

        const initialSeconds = this.mode() === 'pomodoro'
            ? this.pomodoroDuration() * 60
            : 0;

        this.remainingSeconds.set(initialSeconds);
    }

    ngOnDestroy(): void {
        this.stopCountdown();
        void this.audioContext?.close().catch(() => undefined);
    }

    private beginCountdown(seconds: number): void {
        this.remainingSeconds.set(seconds);
        this.endTime = Date.now() + seconds * 1000;
        this.running.set(true);
        this.intervalId = window.setInterval(() => this.tick(), 200);
    }

    private tick(): void {
        const remaining = Math.max(0, Math.ceil((this.endTime - Date.now()) / 1000));
        this.remainingSeconds.set(remaining);

        if (remaining > 0) return;

        this.stopCountdown();
        this.playSound();

        if (this.mode() === 'normal') {
            this.message.set('De tijd is om!');
            return;
        }

        if (this.phase() === 'Studeren') {
            this.beginBreak();
            return;
        }

        this.phase.set('Studeren');
        this.message.set('Pauze voorbij. Tijd om te studeren.');
        this.beginCountdown(this.pomodoroDuration() * 60);
    }

    private beginBreak(): void {
        this.completedStudyBlocks++;

        const studyMinutes = this.pomodoroDuration();
        const longBreak = studyMinutes === 25 && this.completedStudyBlocks % 4 === 0;

        let breakMinutes = studyMinutes === 50 ? 10 : 5;
        if (longBreak) {
            breakMinutes = 15;
        }

        this.phase.set(longBreak ? 'Lange pauze' : 'Korte pauze');
        this.message.set('Studieblok klaar. Tijd voor pauze.');
        this.beginCountdown(breakMinutes * 60);
    }

    private stopCountdown(): void {
        if (this.intervalId !== undefined) {
            window.clearInterval(this.intervalId);
            this.intervalId = undefined;
        }

        this.running.set(false);
    }

    private playSound(): void {
        const audio = this.audioContext;
        if (!audio || audio.state !== 'running') return;

        const tone = audio.createOscillator();
        const volume = audio.createGain();
        const now = audio.currentTime;

        tone.frequency.value = 660;
        volume.gain.setValueAtTime(0.15, now);
        volume.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

        tone.connect(volume);
        volume.connect(audio.destination);
        tone.start(now);
        tone.stop(now + 0.6);
    }
}