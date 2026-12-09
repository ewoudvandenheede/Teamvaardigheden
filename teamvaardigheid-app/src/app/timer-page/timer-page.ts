import { Component, OnDestroy, signal } from '@angular/core';

type TimerMode = 'normal' | 'pomodoro';

@Component({
    selector: 'app-timer-page',
    standalone: true,
    templateUrl: './timer-page.html',
    styleUrl: './timer-page.css',
})
export class TimerPage implements OnDestroy {
    private readonly studySeconds = 25 * 60;
    private readonly shortBreakSeconds = 5 * 60;
    private readonly longBreakSeconds = 15 * 60;

    readonly mode = signal<TimerMode>('normal');
    readonly remainingSeconds = signal(0);
    readonly running = signal(false);
    readonly phase = signal('Studeren');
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

    selectMode(mode: TimerMode): void {
        this.end();
        this.mode.set(mode);
        this.resetDisplay();
    }

    start(minutes: string, seconds: string): void {
        if (this.running()) return;

        let duration = this.studySeconds;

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

        // Activeer audio bij de klik zodat de browser het signaal later kan afspelen.
        if (typeof AudioContext !== 'undefined') {
            this.audioContext ??= new AudioContext();
            void this.audioContext.resume().catch(() => undefined);
        }

        this.message.set('');
        this.beginCountdown(duration);
    }

    end(): void {
        this.stopCountdown();
        this.message.set('');
        this.resetDisplay();
    }

    ngOnDestroy(): void {
        this.stopCountdown();
        void this.audioContext?.close().catch(() => undefined);
    }

    private resetDisplay(): void {
        this.completedStudyBlocks = 0;
        this.phase.set('Studeren');
        this.remainingSeconds.set(this.mode() === 'pomodoro' ? this.studySeconds : 0);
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
            this.completedStudyBlocks++;
            const longBreak = this.completedStudyBlocks % 4 === 0;
            this.phase.set(longBreak ? 'Lange pauze' : 'Korte pauze');
            this.message.set('Studieblok klaar. Tijd voor pauze.');
            this.beginCountdown(longBreak ? this.longBreakSeconds : this.shortBreakSeconds);
        } else {
            this.phase.set('Studeren');
            this.message.set('Pauze voorbij. Tijd om te studeren.');
            this.beginCountdown(this.studySeconds);
        }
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