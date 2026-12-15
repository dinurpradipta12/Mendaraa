import { describe, expect, it } from 'vitest';
import {
  classifyMediaFile,
  computeFittedMediaBox,
  extractImageUrlFromHtml,
  isDirectImageUrl,
} from './canvasMediaIntake';

describe('Canvas Drag & Clipboard Media Intake', () => {
  it('classifies image, video, and audio files accurately', () => {
    expect(classifyMediaFile(new File([''], 'photo.png', { type: 'image/png' }))).toBe('image');
    expect(classifyMediaFile(new File([''], 'photo.webp', { type: '' }))).toBe('image');
    expect(classifyMediaFile(new File([''], 'teaser.mp4', { type: 'video/mp4' }))).toBe('video');
    expect(classifyMediaFile(new File([''], 'song.mp3', { type: 'audio/mpeg' }))).toBe('audio');
    expect(classifyMediaFile(new File([''], 'malware.exe', { type: 'application/x-msdownload' }))).toBeNull();
  });

  it('validates direct image URLs and rejects unsafe schemes', () => {
    expect(isDirectImageUrl('https://example.com/wedding/cover.jpg')).toBe(true);
    expect(isDirectImageUrl('https://images.unsplash.com/photo-12345?auto=format')).toBe(true);
    expect(isDirectImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isDirectImageUrl('javascript:alert(1)')).toBe(false);
    expect(isDirectImageUrl('hello world not a url')).toBe(false);
  });

  it('extracts safe image src from pasted HTML and rejects javascript URLs', () => {
    expect(
      extractImageUrlFromHtml('<img src="https://cdn.example.com/a.png?w=800&amp;q=80" alt="x">')
    ).toBe('https://cdn.example.com/a.png?w=800&q=80');
    expect(extractImageUrlFromHtml('<img src="javascript:alert(1)">')).toBeNull();
    expect(extractImageUrlFromHtml('<p>just text</p>')).toBeNull();
  });

  it('fits media proportionally while respecting drop coordinates and canvas bounds', () => {
    const box = computeFittedMediaBox(2000, 1000, 1080, 760, 500, 350);
    expect(box.width).toBe(460);
    expect(box.height).toBe(230);
    expect(box.x).toBe(270);
    expect(box.y).toBe(235);

    const clamped = computeFittedMediaBox(400, 400, 1080, 760, 10, 10);
    expect(clamped.x).toBe(0);
    expect(clamped.y).toBe(0);
  });
});
