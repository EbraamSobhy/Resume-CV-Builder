import { Component, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

@Component({
  selector: 'app-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './form.html',
})
export class Form {
  @ViewChild('resumePreview')
  resumePreview!: ElementRef<HTMLElement>;

  resumeForm: FormGroup;

  submittedData: any = null;

  isGenerating = false;

  constructor(private fb: FormBuilder) {
    this.resumeForm = this.fb.group({
      personalInfo: this.fb.group({
        firstName: ['', Validators.required],
        lastName: ['', Validators.required],
        jobTitle: ['', Validators.required],
        email: ['', [Validators.required, Validators.email]],
        phone: [''],
        address: [''],
        city: [''],
        country: [''],
        linkedIn: [''],
        portfolio: [''],
        github: [''],
      }),

      summary: [''],

      experience: this.fb.array([this.createExperience()]),
      education: this.fb.array([this.createEducation()]),
      skills: [''],
      projects: this.fb.array([]),
      certifications: this.fb.array([]),
      languages: [''],
    });
  }

  // ---------- Form Arrays ----------

  get experience(): FormArray {
    return this.resumeForm.get('experience') as FormArray;
  }

  get education(): FormArray {
    return this.resumeForm.get('education') as FormArray;
  }

  get projects(): FormArray {
    return this.resumeForm.get('projects') as FormArray;
  }

  get certifications(): FormArray {
    return this.resumeForm.get('certifications') as FormArray;
  }

  // ---------- Create Form Groups ----------

  createExperience(): FormGroup {
    return this.fb.group({
      company: [''],
      position: [''],
      location: [''],
      startDate: [''],
      endDate: [''],
      current: [false],
      description: [''],
    });
  }

  createEducation(): FormGroup {
    return this.fb.group({
      institution: [''],
      degree: [''],
      field: [''],
      startDate: [''],
      endDate: [''],
      grade: [''],
    });
  }

  createProject(): FormGroup {
    return this.fb.group({
      name: [''],
      link: [''],
      description: [''],
    });
  }

  createCertification(): FormGroup {
    return this.fb.group({
      name: [''],
      organization: [''],
      date: [''],
    });
  }

  // ---------- Add / Remove ----------

  addExperience(): void {
    this.experience.push(this.createExperience());
  }

  removeExperience(index: number): void {
    this.experience.removeAt(index);
  }

  addEducation(): void {
    this.education.push(this.createEducation());
  }

  removeEducation(index: number): void {
    this.education.removeAt(index);
  }

  addProject(): void {
    this.projects.push(this.createProject());
  }

  removeProject(index: number): void {
    this.projects.removeAt(index);
  }

  addCertification(): void {
    this.certifications.push(this.createCertification());
  }

  removeCertification(index: number): void {
    this.certifications.removeAt(index);
  }

  // ---------- Submit ----------

  onSubmit(): void {
    if (this.resumeForm.invalid) {
      this.resumeForm.markAllAsTouched();
      return;
    }

    this.submittedData = this.resumeForm.getRawValue();

    console.log('Resume Data:', this.submittedData);
  }

  // ---------- Generate PDF ----------

  async generatePDF(): Promise<void> {
    if (!this.submittedData) {
      return;
    }

    if (!this.resumePreview) {
      console.error('Resume preview element not found.');
      return;
    }

    this.isGenerating = true;

    try {
      const element = this.resumePreview.nativeElement;

      const fullName = [
        this.submittedData.personalInfo.firstName,
        this.submittedData.personalInfo.lastName,
      ]
        .filter(Boolean)
        .join('_');
      const fileName = `${fullName || 'resume'}_CV.pdf`;

      // Capture the preview. html2canvas-pro supports modern CSS colors (oklch, etc.)
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      // A4 portrait page setup (mm)
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const pageW = 210;
      const pageH = 297;
      const margin = 10;
      const imgW = pageW - margin * 2;
      const usableH = pageH - margin * 2;

      const pxPerMm = canvas.width / imgW;
      const pageHpx = Math.floor(usableH * pxPerMm);

      // Positions (in canvas pixels) of blocks that should not be split across pages
      const elRect = element.getBoundingClientRect();
      const cssToCanvas = canvas.width / elRect.width;
      const avoidBlocks = Array.from(
        element.querySelectorAll<HTMLElement>('.break-inside-avoid'),
      ).map((el) => {
        const r = el.getBoundingClientRect();
        return {
          top: (r.top - elRect.top) * cssToCanvas,
          bottom: (r.bottom - elRect.top) * cssToCanvas,
        };
      });

      let y = 0;
      let isFirstPage = true;

      while (y < canvas.height) {
        let end = Math.min(y + pageHpx, canvas.height);

        // If the cut would slice through an "avoid" block, move the cut above it
        if (end < canvas.height) {
          const original = end;
          for (const b of avoidBlocks) {
            if (b.top > y && b.top < original && b.bottom > original) {
              end = Math.min(end, Math.floor(b.top));
            }
          }
        }

        // Safety: always advance
        if (end <= y) {
          end = Math.min(y + pageHpx, canvas.height);
        }

        const sliceH = end - y;

        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceH;

        const ctx = pageCanvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not get 2D canvas context.');
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

        if (!isFirstPage) {
          pdf.addPage();
        }

        pdf.addImage(
          pageCanvas.toDataURL('image/jpeg', 0.98),
          'JPEG',
          margin,
          margin,
          imgW,
          sliceH / pxPerMm,
        );

        isFirstPage = false;
        y = end;
      }

      pdf.save(fileName);
    } catch (error) {
      console.error('PDF generation error:', error);
    } finally {
      this.isGenerating = false;
    }
  }

  // ---------- Reset ----------

  resetForm(): void {
    this.resumeForm.reset();

    this.submittedData = null;

    this.experience.clear();
    this.experience.push(this.createExperience());

    this.education.clear();
    this.education.push(this.createEducation());

    this.projects.clear();

    this.certifications.clear();
  }
}
