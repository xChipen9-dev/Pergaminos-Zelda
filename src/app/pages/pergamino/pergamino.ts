import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import jsPDF from 'jspdf';
import { Subscription, debounceTime } from 'rxjs';

type Rareza = 'COMUN' | 'RARO' | 'EPICO' | 'SAGRADO';

@Component({
  selector: 'app-pergamino',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './pergamino.html',
  styleUrls: ['./pergamino.css'],
})
export class PergaminoComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private sanitizer = inject(DomSanitizer);

  previewUrl: SafeResourceUrl | null = null;
  private sub?: Subscription;

  private LOGO_BASE64: string | null = null;

  form = this.fb.group({
    codigo: ['HYR-0001', [Validators.required, Validators.pattern(/^HYR-\d{4}$/)]],
    rango: ['RARO' as Rareza, [Validators.required]],
    encargado: ['Consejo de Hyrule', [Validators.required, Validators.minLength(3)]],
    objetivo: [
      'Escriba el mensaje sagrado destinado a Hyrule. Si es Sagrado, mantenga el contenido bajo juramento.',
      [Validators.required, Validators.minLength(20), Validators.maxLength(4000)],
    ],
  });

  ngOnInit(): void {
  this.sub = this.form.valueChanges
    .pipe(debounceTime(220))
    .subscribe(() => this.regenerarPreview());

  this.regenerarPreview();
}

  ngOnDestroy(): void {
  this.sub?.unsubscribe();
}

  generarYDescargar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const doc = this.crearPdf();
    const codigo = this.form.value.codigo ?? 'HYR-XXXX';
    doc.save(`Pergamino_${codigo}.pdf`);
  }

  regenerarPreview(): void {
  const doc = this.crearPdf();

  const dataUrl = doc.output('datauristring');
  this.previewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(dataUrl);
}

  private async assetToDataUrl(url: string): Promise<string> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`No se pudo cargar ${url}`);
    const blob = await res.blob();

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  private crearPdf(): jsPDF {
    const v = this.form.getRawValue();
    const codigo = v.codigo ?? '';
    const rareza = (v.rango ?? 'RARO') as Rareza;
    const remitente = v.encargado ?? '';
    const contenido = v.objetivo ?? '';

    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    const margin = 46;
    const framePad = 18;

    const drawBackground = () => {
      doc.setFillColor(245, 232, 205);
      doc.rect(0, 0, pageW, pageH, 'F');

      doc.setDrawColor(210, 190, 150);
      doc.setLineWidth(12);
      doc.rect(6, 6, pageW - 12, pageH - 12);

      doc.setDrawColor(190, 165, 120);
      doc.setLineWidth(4);
      doc.rect(18, 18, pageW - 36, pageH - 36);
    };

    const drawFrame = () => {
      doc.setDrawColor(110, 75, 45);
      doc.setLineWidth(1.8);
      doc.rect(margin, margin, pageW - margin * 2, pageH - margin * 2);

      doc.setLineWidth(0.8);
      doc.setDrawColor(150, 110, 70);
      doc.rect(
        margin + framePad,
        margin + framePad,
        pageW - (margin + framePad) * 2,
        pageH - (margin + framePad) * 2
      );

      doc.setLineWidth(0.6);
      doc.setDrawColor(120, 90, 60);
      doc.line(margin + framePad, margin + 110, pageW - margin - framePad, margin + 110);
    };

    const drawHeader = () => {
      if (this.LOGO_BASE64) {
  try {
    const fmt = this.LOGO_BASE64.startsWith('data:image/png') ? 'PNG' : 'JPEG';
    doc.addImage(this.LOGO_BASE64, fmt as any, margin + 22, margin + 22, 58, 58);
  } catch (e) {
    console.error('❌ Error addImage:', e);
  }
}

      doc.setTextColor(55, 38, 24);
      doc.setFont('times', 'bold');
      doc.setFontSize(22);
      doc.text('PERGAMINO DE HYRULE', pageW / 2, margin + 54, { align: 'center' });

      doc.setFont('times', 'italic');
      doc.setFontSize(12);
      doc.setTextColor(85, 60, 42);
      doc.text('Archivo Sagrado — Reino de Hyrule', pageW / 2, margin + 78, { align: 'center' });

      const tagX = pageW - margin - framePad - 10;
      const tagY = margin + 48;
      doc.setFont('courier', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(85, 60, 42);
      doc.text(`RAREZA: ${rareza}`, tagX, tagY, { align: 'right' });
    };

    const drawMeta = () => {
      const leftX = margin + framePad + 10;
      const topY = margin + 140;

      doc.setFont('courier', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(40, 28, 18);

      doc.text('CÓDIGO:', leftX, topY);
      doc.text('RAREZA:', leftX, topY + 20);
      doc.text('REMITENTE:', leftX, topY + 40);

      doc.setFont('courier', 'normal');
      doc.text(`${codigo}`, leftX + 100, topY);
      doc.text(`${rareza}`, leftX + 100, topY + 20);
      doc.text(`${remitente}`, leftX + 100, topY + 40);

      doc.setDrawColor(140, 110, 80);
      doc.setLineWidth(0.6);
      doc.line(leftX, topY + 58, pageW - margin - framePad - 10, topY + 58);
    };

    const renderContenidoMultiPagina = () => {
      const boxX = margin + framePad + 10;
      const boxY = margin + 220;
      const boxW = pageW - (margin + framePad + 10) * 2;

      doc.setFont('times', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(55, 38, 24);
      doc.text('CONTENIDO DEL PERGAMINO', boxX, boxY);

      doc.setFont('times', 'normal');
      doc.setFontSize(12);
      doc.setTextColor(35, 25, 16);

      const lines = doc.splitTextToSize(contenido, boxW);
      const lineHeight = 16;
      let y = boxY + 22;

      const bottomSafe = pageH - margin - 140;

      for (let i = 0; i < lines.length; i++) {
        if (y > bottomSafe) {
          doc.addPage();

          drawBackground();
          drawFrame();
          drawHeader();

          doc.setFont('times', 'bold');
          doc.setFontSize(14);
          doc.setTextColor(55, 38, 24);
          doc.text('CONTENIDO (continuación)', boxX, margin + 140);

          doc.setFont('times', 'normal');
          doc.setFontSize(12);
          doc.setTextColor(35, 25, 16);

          y = margin + 162;
        }

        doc.text(String(lines[i]), boxX, y);
        y += lineHeight;
      }
    };

    const drawFirmaYSello = () => {
      const sigY = pageH - margin - 90;
      const leftX = margin + framePad + 10;

      doc.setDrawColor(120, 90, 60);
      doc.setLineWidth(0.6);

      doc.line(leftX, sigY, leftX + 260, sigY);
      doc.setFont('times', 'italic');
      doc.setFontSize(10);
      doc.setTextColor(85, 60, 42);
      doc.text('Custodia del Archivo', leftX, sigY + 14);

      const sealCX = pageW - margin - 95;
      const sealCY = pageH - margin - 115;
      this.drawHylianCrestSealVector(doc, sealCX, sealCY);

      doc.setFont('courier', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(95, 70, 50);
      doc.text('Generado localmente en el navegador — Sin servidor', pageW / 2, pageH - margin + 20, {
        align: 'center',
      });
    };

    drawBackground();
    drawFrame();
    drawHeader();
    drawMeta();
    renderContenidoMultiPagina();
    drawFirmaYSello();

    return doc;
  }

  private drawHylianCrestSealVector(doc: jsPDF, cx: number, cy: number) {
  const R = 40;

  doc.setFillColor(214, 178, 94);
  doc.setDrawColor(110, 80, 30);
  doc.setLineWidth(1.4);
  doc.circle(cx, cy, R, 'FD');

  doc.setDrawColor(245, 230, 180);
  doc.setLineWidth(1.2);
  doc.circle(cx, cy, R - 8);

  doc.setFont('times', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(80, 55, 20);
  doc.text('Zelda', cx, cy - 4, { align: 'center' });

  doc.setFont('times', 'italic');
  doc.setFontSize(10);
  doc.text('Hyrule', cx, cy + 14, { align: 'center' });
}

  get f() {
    return this.form.controls;
  }
}