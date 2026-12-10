import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'memoize',
  pure: true,
  standalone: true
})
export class MemoizePipe implements PipeTransform {
  transform(item: any, fn: Function, ...args: any[]) {
    // If we only have the item and the function, call it as fn(item)
    // If we have extra arguments, apply them
    if (args && args.length > 0) {
        return fn(item, ...args);
    }
    return fn(item);
  }
}
