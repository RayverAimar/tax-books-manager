import { describe, it, expect } from 'vitest';
import { fileNameOf } from '../file-name';

describe('fileNameOf', () => {
  it('saca el nombre del archivo de rutas de macOS y de Windows', () => {
    expect(fileNameOf('/Users/x/LE20498053573.zip')).toBe('LE20498053573.zip');
    expect(fileNameOf('C:\\Users\\x\\LE20498053573.zip')).toBe('LE20498053573.zip');
    expect(fileNameOf('solo.zip')).toBe('solo.zip');
  });
});
