import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import SurveyResultsCard from './SurveyResultsCard';
import '../survey.css';

// 📋 상단 헤더 「설문 결과」 버튼으로 여는 창
// — 바깥(어두운 배경) 누르기 · 오른쪽 위 ✕ · Esc 로 닫힌다.
// — 휴대폰에서는 화면을 거의 채우는 시트처럼, PC 에서는 가운데 넓은 창으로 뜬다.
export default function SurveyResultsModal({ survey, onClose }) {
  const cardRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    // 창을 열면 닫기 버튼에 초점을 두어, 키보드·스크린리더에서도 바로 닫을 수 있게
    if (closeRef.current) closeRef.current.focus();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);

    // 창이 열려 있는 동안 뒤 화면이 따라 스크롤되지 않게
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="svr-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="svr-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="houseSurveyTitle"
        ref={cardRef}
      >
        <div className="svr-modal-bar">
          <button
            type="button"
            className="svr-modal-close"
            onClick={onClose}
            aria-label="설문 결과 창 닫기"
            ref={closeRef}
          >
            <X size={20} strokeWidth={2.4} />
          </button>
        </div>
        <div className="svr-modal-scroll">
          <SurveyResultsCard survey={survey} />
        </div>
      </div>
    </div>
  );
}
