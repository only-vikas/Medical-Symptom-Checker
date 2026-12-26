export default function SearchInput({ value, onChange, placeholder = 'Search...', ariaLabel }) {
  return (
    <label className="tp-search-wrap">
      <span className="material-symbols-outlined tp-search-icon" aria-hidden="true">
        search
      </span>
      <input
        type="search"
        className="tp-search-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
      />
      {value && (
        <button
          type="button"
          className="tp-search-clear"
          onClick={() => onChange('')}
          aria-label="Clear search"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
            close
          </span>
        </button>
      )}
    </label>
  );
}
