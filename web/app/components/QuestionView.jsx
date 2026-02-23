"use client";

import { useMemo, useState } from "react";

function champImageUrl(imageKey) {
  return imageKey ? `/champs/${imageKey}.jpg` : null;
}

export default function QuestionView({ myTurn, question, revealed, removedIndexes, onAnswer, onSkip, onFifty }) {
  const [picked, setPicked] = useState(null);

  const img = useMemo(() => champImageUrl(question?.imageKey), [question]);

  if (!question) return null;

  const blackout = question.type === "blackout" && !revealed;

  return (
    <div className="card">
      <div className="muted">Category: {question.category} | Type: {question.type}</div>
      <h2>{myTurn ? "Your turn" : "Waiting..."}</h2>
      <div style={{ marginBottom: 10 }}>{question.question}</div>

      {question.type === "blackout" && img && (
        <div className="imgBox" style={{ marginBottom: 12 }}>
          <img src={img} alt="blackout" className={blackout ? "blackout" : ""} />
        </div>
      )}

      <div className="grid2">
        {question.choices.map((c, idx) => {
          const removed = (removedIndexes || []).includes(idx);
          return (
            <button
              key={idx}
              className="choice"
              disabled={!myTurn || removed || revealed}
              onClick={() => {
                setPicked(idx);
                onAnswer(idx);
              }}
            >
              {removed ? "(removed)" : c}
            </button>
          );
        })}
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        <button disabled={!myTurn || revealed} onClick={onSkip}>Skip (-1)</button>
        <button disabled={!myTurn || revealed} onClick={onFifty}>50/50 (once)</button>
      </div>

      {picked !== null && revealed && <div className="muted" style={{ marginTop: 10 }}>Locked in: {picked + 1}</div>}
    </div>
  );
}
