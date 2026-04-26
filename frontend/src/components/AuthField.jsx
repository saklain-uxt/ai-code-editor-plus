export default function AuthField({ id, label, type, placeholder, value, onChange }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-slate-200">{label}</span>
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full rounded-2xl border border-white/10 bg-white/6 px-4 py-3.5 text-sm text-white outline-none transition duration-200 placeholder:text-slate-500 focus:border-cyan-300/70 focus:bg-white/10 focus:ring-4 focus:ring-cyan-400/15"
      />
    </label>
  );
}
