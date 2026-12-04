import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Arrow, { type ArrowDirection, type ArrowProps } from '../../Arrow/Arrow';
import {
  generateBoard,
  canSpell,
  formatTime,
  getWordScore,
  validateLink,
} from '../../../utils/game';
import { useWordList } from '../../../context/WordListContext';
import LocalRoundResultModal from '../../RoundResultModal/Local/RoundResultModal';
import '../index.css';
import { clearSessionFromStorage } from '../../../utils/session';

const ROUND_LENGTH = 180;
const shouldBeInPortrait = /iPhone|iPod|Android/i.test(navigator.userAgent);
const MIN_LENGTH = 3;

const urlParams = new URLSearchParams(window.location.search);
const isChallengeGame = validateLink(urlParams);
const initBoard = generateBoard(4, urlParams);

function LocalBoggle() {
  const [boardDimension, setBoardDimension] = useState(Math.sqrt(initBoard.length));
  const [board, setBoard] = useState(initBoard);
  const [word, setWord] = useState('');
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [totalScore, setTotalScore] = useState(0);
  const [currScore, setCurrScore] = useState(0);
  const [highlighted, setHighlighted] = useState<number[]>([]);
  const [arrows, setArrows] = useState<ArrowProps[]>([]);
  const [prevIndex, setPrevIndex] = useState(-1);
  const [secondsLeft, setSecondsLeft] = useState(ROUND_LENGTH);
  const [roundOver, setRoundOver] = useState(false);
  const [challengeGame, setChallengeGame] = useState(isChallengeGame);
  const [scoreAnimations, setScoreAnimations] = useState<{ id: number; points: number }[]>([]);
  const [errorAnimations, setErrorAnimations] = useState<{ id: number; message: string }[]>([]);
  const [isPortrait, setIsPortrait] = useState(
    window.matchMedia('(orientation: portrait)').matches,
  );

  const validWords = useWordList();

  const id = useRef<string | null>(null);
  const letterRefs = useRef<Record<number, HTMLSpanElement | null>>({});
  const selectionActiveRef = useRef(false);
  const roundSubmittedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const placeHolder =
    scoreAnimations.length > 0
      ? 'Nice!'
      : errorAnimations.length > 0
        ? errorAnimations[errorAnimations.length - 1].message
        : 'Build a word';

  const ROWS = Math.sqrt(board.length);
  const COLS = ROWS;

  useEffect(() => {
    const handleOrientationChange = (e: MediaQueryListEvent) => {
      setIsPortrait(e.matches);
    };

    clearSessionFromStorage();

    if (isChallengeGame) {
      id.current = urlParams.get('id');
    }

    const mediaQuery = window.matchMedia('(orientation: portrait)');

    mediaQuery.addEventListener('change', handleOrientationChange);

    return () => {
      mediaQuery.removeEventListener('change', handleOrientationChange);
    };
  }, []);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setSecondsLeft((prevTime) => {
        if (prevTime === 0) {
          setRoundOver(true);
          roundSubmittedRef.current = true;
          clearInterval(intervalId);
        }
        return prevTime - 1;
      });
    }, 1000);

    return () => clearInterval(intervalId);
  }, [roundOver]);

  const handleChangeBoard = (dimension: number) => {
    setBoardDimension(dimension);
    setWord('');
    setFoundWords([]);
    setCurrScore(0);
    setHighlighted([]);
    setPrevIndex(-1);
    setRoundOver(false);
    setArrows([]);
    setSecondsLeft(ROUND_LENGTH);
    setBoard(generateBoard(dimension));
    roundSubmittedRef.current = false;
    selectionActiveRef.current = false;
  };

  const triggerScoreAnimation = (points: number) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setScoreAnimations((prev) => [...prev, { id, points }]);
    window.setTimeout(() => {
      setScoreAnimations((prev) => prev.filter((a) => a.id !== id));
    }, 1000);
  };

  const triggerErrorAnimation = (message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setErrorAnimations((prev) => [...prev, { id, message }]);
    inputRef.current?.classList.add('invalid');
    setTimeout(() => {
      inputRef.current?.classList.remove('invalid');
      setErrorAnimations((prev) => prev.filter((a) => a.id !== id));
    }, 1000);
  };

  const validMove = (index: number) => {
    if (!selectionActiveRef.current || highlighted.includes(index)) return false;

    const row = Math.floor(index / ROWS);
    const prevRow = Math.floor(prevIndex / ROWS);
    const col = index % COLS;
    const prevCol = prevIndex % COLS;

    if (row === prevRow && Math.abs(index - prevIndex) === 1) return true;
    if (col === prevCol && Math.abs(index - prevIndex) === COLS) return true;

    return Math.abs(row - prevRow) === 1 && Math.abs(col - prevCol) === 1;
  };

  const drawArrow = (to: number, from: number) => {
    const fromElement = letterRefs.current[from];
    const toElement = letterRefs.current[to];

    if (!fromElement || !toElement) return;

    const fromRect = fromElement.getBoundingClientRect();
    const toRect = toElement.getBoundingClientRect();

    const scrollX = window.scrollX || window.pageXOffset;
    const scrollY = window.scrollY || window.pageYOffset;

    const midX = (fromRect.left + toRect.right) / 2 + scrollX;
    const midY = (fromRect.top + toRect.bottom) / 2 + scrollY;

    const left = `${midX}px`;
    const top = `${midY}px`;
    let direction: ArrowDirection;

    if (to === from + 1) {
      direction = 'right';
    } else if (to === from - 1) {
      direction = 'left';
    } else if (to === from + COLS) {
      direction = 'down';
    } else if (to === from - COLS) {
      direction = 'up';
    } else if (to === from + COLS + 1) {
      direction = 'bottom-right';
    } else if (to === from + COLS - 1) {
      direction = 'bottom-left';
    } else if (to === from - COLS + 1) {
      direction = 'top-right';
    } else if (to === from - COLS - 1) {
      direction = 'top-left';
    }

    setArrows((prev) => [...prev, { direction, top, left, boardDimension }]);
  };

  const startSelection = (letter: string, index: number) => {
    selectionActiveRef.current = true;
    setWord(letter);
    setHighlighted([index]);
    setPrevIndex(index);
  };

  const continueSelection = (letter: string, index: number) => {
    if (!validMove(index)) return;

    setWord((prev) => prev + letter);
    drawArrow(index, prevIndex);
    setHighlighted((prev) => [...prev, index]);
    setPrevIndex(index);
  };

  const getValidMessage = (word: string, isTyped: boolean): string => {
    if (word.length < MIN_LENGTH) return 'Too short.';
    if (foundWords.includes(word)) return 'Already found.';
    if (!validWords.has(word)) return 'Not in word list.';
    if (isTyped && !canSpell(board, word)) return "Can't spell.";

    return 'valid';
  };

  const handleCheckWord = () => {
    const message = getValidMessage(word, true);
    if (message === 'valid') {
      const score = getWordScore(word, boardDimension);

      setFoundWords((prev) => [word, ...prev]);
      setCurrScore((prev) => prev + score);
      setTotalScore((prev) => prev + score);
      triggerScoreAnimation(score);
    } else {
      triggerErrorAnimation(message);
    }

    setWord('');
    setHighlighted([]);
    setPrevIndex(-1);
    setArrows([]);
  };

  const endSelection = () => {
    if (!selectionActiveRef.current) return;

    selectionActiveRef.current = false;

    const message = getValidMessage(word, false);
    if (message === 'valid') {
      const score = getWordScore(word, boardDimension);

      setFoundWords((prev) => [word, ...prev]);
      setCurrScore((prev) => prev + score);
      setTotalScore((prev) => prev + score);
      triggerScoreAnimation(score);
    } else {
      triggerErrorAnimation(message);
    }

    setWord('');
    setHighlighted([]);
    setPrevIndex(-1);
    setArrows([]);
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!selectionActiveRef.current) return;

    const touch = event.touches[0];

    if (!touch) return;

    const x = touch.clientX;
    const y = touch.clientY;

    for (let index = 0; index < ROWS * COLS; index++) {
      const el = letterRefs.current[index];

      if (!el) continue;

      const rect = el.getBoundingClientRect();

      const containsPoint = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

      if (containsPoint) {
        continueSelection(board[index], index);
        break;
      }
    }
  };

  const handleOnChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = event.target.value.toLowerCase();
    if (newValue.length === 0 || /^[a-zA-Z]+$/.test(newValue)) {
      setWord(newValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleCheckWord();
    }
  };

  const handleNextRound = () => {
    setWord('');
    setFoundWords([]);
    setCurrScore(0);
    setHighlighted([]);
    setPrevIndex(-1);
    setRoundOver(false);
    setArrows([]);
    setSecondsLeft(ROUND_LENGTH);
    setChallengeGame(false);
    setBoard(generateBoard(boardDimension));

    id.current = null;
    roundSubmittedRef.current = false;
    selectionActiveRef.current = false;

    urlParams.delete('board');
    urlParams.delete('id');
    const newUrl = `${window.location.origin}${window.location.pathname}`;
    window.history.replaceState({}, '', newUrl);
  };

  if (!isPortrait && shouldBeInPortrait) {
    return (
      <div className="orientation-overlay">
        <p>
          Please rotate your device to portrait mode<span> 📱</span>
        </p>
      </div>
    );
  }

  return (
    <section className="game-shell">
      <div className="game-board-panel">
        <div className="game-status-row">
          <div>
            <p className="game-eyebrow">Total Score: {totalScore}</p>
            <div className="word-entry-row">
              <input
                ref={inputRef}
                className="word-input"
                value={word}
                onChange={handleOnChange}
                onKeyDown={handleKeyDown}
                maxLength={25}
                placeholder={placeHolder}
              />
              {scoreAnimations.map((anim) => (
                <div key={anim.id} className="points-fly">
                  +{anim.points}
                </div>
              ))}
            </div>
          </div>
          <div className="game-timer">{formatTime(secondsLeft)}</div>
        </div>

        <div className="game-grid-container">
          <div
            className={`letter-grid letter-grid-${boardDimension}`}
            onPointerLeave={endSelection}
            onTouchMove={handleTouchMove}
          >
            {board.map((letter, index) => (
              <div key={index} className={`dice-container dice-container-${boardDimension}`}>
                <span
                  ref={(el) => {
                    letterRefs.current[index] = el;
                  }}
                  className={`letter letter-${boardDimension} ${highlighted.includes(index) ? 'active' : ''}`}
                  onPointerDown={() => startSelection(letter, index)}
                  onPointerEnter={() => continueSelection(letter, index)}
                  onPointerUp={endSelection}
                >
                  {letter}
                </span>
              </div>
            ))}
          </div>
          <div className="game-sidebar">
            <div className="word-container">
              <h3>Words</h3>
              <ul>
                {foundWords.map((foundWord) => (
                  <li key={foundWord}>{foundWord}</li>
                ))}
              </ul>
            </div>
            <div className="score-container">
              <h3>Score</h3>
              <p className="score-value">{currScore}</p>
            </div>
          </div>
        </div>
        {!challengeGame && (
          <div id="board-changer">
            <button onClick={() => handleChangeBoard(4)}>4x4</button>
            <button onClick={() => handleChangeBoard(5)}>5x5</button>
          </div>
        )}
      </div>

      {createPortal(
        arrows.map((arrow, index) => (
          <Arrow
            key={index}
            direction={arrow.direction}
            top={arrow.top}
            left={arrow.left}
            boardDimension={boardDimension}
          />
        )),
        document.body,
      )}
      {roundOver && (
        <LocalRoundResultModal
          player={{
            playerId: '',
            name: 'Results',
            submittedWords: foundWords,
            acceptedWords: foundWords,
            points: currScore,
            totalWords: foundWords.length,
            totalScore: 0,
          }}
          dimension={boardDimension}
          // eslint-disable-next-line react-hooks/refs
          gameId={id.current}
          board={board}
          onNextRound={handleNextRound}
        />
      )}
    </section>
  );
}

export default LocalBoggle;
