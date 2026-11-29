import type { MessageKey } from './es';

/**
 * Traducción al inglés. Las claves que falten caen al español, así que se
 * puede ir completando de a poco.
 */
export const en: Partial<Record<MessageKey, string>> = {
  'app.tagline': 'Free game analysis, in your browser',
  'app.newGame': 'New game',
  'app.back': 'Back',
  'import.title': 'Load a game',
  'import.tab.fen': 'Position (FEN)',
  'import.pgn.label': 'Paste one or more games in PGN',
  'import.pgn.load': 'Load PGN',
  'import.pgn.upload': 'Upload .pgn file',
  'import.pgn.drop': 'or drop the file here',
  'import.pgn.sample': 'Try a sample game',
  'import.fen.label': 'Paste a position in FEN',
  'import.fen.load': 'Analyze position',
  'import.fen.start': 'Use the starting position',
  'board.flip': 'Flip board',
  'board.first': 'First move',
  'board.prev': 'Previous move',
  'board.next': 'Next move',
  'board.last': 'Last move',
  'board.white': 'White',
  'board.black': 'Black',
  'analysis.mode.fast': 'Fast',
  'analysis.mode.deep': 'Deep',
  'analysis.start': 'Analyze game',
  'analysis.cancel': 'Cancel',
  'class.brilliant': 'Brilliant',
  'class.great': 'Great',
  'class.best': 'Best',
  'class.excellent': 'Excellent',
  'class.good': 'Good',
  'class.book': 'Book',
  'class.inaccuracy': 'Inaccuracy',
  'class.mistake': 'Mistake',
  'class.blunder': 'Blunder',
  'summary.accuracy': 'Accuracy',
};
