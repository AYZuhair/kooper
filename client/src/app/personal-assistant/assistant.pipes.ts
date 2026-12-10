import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';

@Pipe({
  name: 'parseContent',
  standalone: true,
  pure: true
})
export class ParseContentPipe implements PipeTransform {
  transform(content: string): { type: 'text' | 'generated'; value: string }[] {
    if (!content) return [];
    
    // We match [GEN_CONTENT]...[/GEN_CONTENT] tags globally.
    // The regex ensures it grabs everything in between the tags, spanning multiple lines.
    const regex = /\[GEN_CONTENT\]([\s\S]*?)\[\/GEN_CONTENT\]/g;
    
    let parts: { type: 'text' | 'generated'; value: string }[] = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(content)) !== null) {
      if (match.index > lastIndex) {
        parts.push({
          type: 'text',
          value: content.slice(lastIndex, match.index)
        });
      }
      
      parts.push({
        type: 'generated',
        value: match[1]
      });
      
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < content.length) {
      parts.push({
        type: 'text',
        value: content.slice(lastIndex)
      });
    }

    return parts;
  }
}


@Pipe({
  name: 'renderMarkdown',
  standalone: true,
  pure: true
})
export class RenderMarkdownPipe implements PipeTransform {
  constructor(private sanitizer: DomSanitizer) {}

  transform(text: string): SafeHtml {
    if (!text) return '';
    const rawHtml = marked.parse(text) as string;
    return this.sanitizer.bypassSecurityTrustHtml(rawHtml);
  }
}
@Pipe({
  name: 'safeStyle',
  standalone: true,
  pure: true
})
export class SafeStylePipe implements PipeTransform {
  constructor(private sanitizer: DomSanitizer) {}
  transform(value: any): any {
    return this.sanitizer.bypassSecurityTrustStyle(value);
  }
}
