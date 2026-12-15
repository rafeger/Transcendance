import { useTranslation } from "react-i18next";

function LanguageSelector() {
    const { i18n } = useTranslation();

    return (
        <select value={i18n.language} onChange={(event) =>
            i18n.changeLanguage(event.target.value)}>
                <option value='fr'>Français</option>
                <option value='en'>English</option>
                <option value='ko'>한국어</option>
                <option value='fa'>فارسی</option>
        </select>
    );
}

export default LanguageSelector;