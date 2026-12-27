import React, { useState, useEffect } from 'react';
import { Megaphone, Edit3, Check, X } from 'lucide-react';

// 운영 안내문에서 `[완료]` 표시(줄 앞·중간·뒤 어디든)를 빨간 배지로 보여 준다.
// 저장되는 글자는 그대로 `[완료]` 텍스트이고(편집 textarea 에서도 순수 텍스트),
// 화면에 그릴 때만 나눠서 span 으로 감싼다. (dangerouslySetInnerHTML 사용 안 함)
const DONE_TAG_PATTERN = /(\[완료\])/g;

function renderNoticeText(text) {
  if (typeof text !== 'string' || !text.includes('[완료]')) return text;
  const parts = text.split(DONE_TAG_PATTERN);
  return parts.map((part, index) => (
    part === '[완료]'
      ? <span key={`done-${index}`} className="notice-done-tag">[완료]</span>
      : <React.Fragment key={`txt-${index}`}>{part}</React.Fragment>
  ));
}

export default function NoticeBanner({ 
  year, 
  month, 
  noticeText, 
  onSaveNotice 
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(noticeText || '');

  // 외부(Firestore 실시간 업데이트 등)에서 noticeText가 바뀔 때 동기화
  useEffect(() => {
    if (!isEditing) {
      setEditText(noticeText || '');
    }
  }, [noticeText, isEditing]);

  const handleStartEdit = () => {
    setEditText(noticeText || '');
    setIsEditing(true);
  };

  const handleSave = () => {
    onSaveNotice(editText);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditText(noticeText || '');
    setIsEditing(false);
  };

  return (
    <section className="notice-card" aria-label="운영 안내문">
      <div className="notice-header">
        <div className="notice-title-wrap">
          <Megaphone size={18} />
          <span>{year}년 {month}월 스튜디오 운영 안내사항</span>
        </div>

        {!isEditing ? (
          <button 
            className="notice-edit-btn" 
            onClick={handleStartEdit}
            title="운영 안내문 문구 수정"
          >
            <Edit3 size={13} />
            <span>수정</span>
          </button>
        ) : (
          <div className="notice-edit-actions">
            <button 
              className="btn-pill" 
              onClick={handleCancel}
            >
              <X size={13} />
              <span>취소</span>
            </button>
            <button 
              className="btn-pill btn-primary" 
              onClick={handleSave}
            >
              <Check size={13} />
              <span>저장 및 공유</span>
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <textarea
          className="notice-textarea"
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          placeholder="이번 달 레슨 운영 안내, 휴원 일정, 준비사항 등을 자유롭게 입력하세요 (실시간 공유됩니다)."
          autoFocus
        />
      ) : (
        <div className="notice-content">
          {noticeText ? renderNoticeText(noticeText) : (
            <span style={{ color: 'var(--color-text-tertiary)', fontStyle: 'italic' }}>
              등록된 운영 안내문이 없습니다. 우측 '수정' 버튼을 눌러 공지사항을 작성해보세요.
            </span>
          )}
        </div>
      )}
    </section>
  );
}
