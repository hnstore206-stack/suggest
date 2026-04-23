module.exports = {
    // Bot Token (Replace with your actual token)
    token: "MTQ1NzE0MjkzODk2MTMxMzgwMg.GNBZZH.M7EpnP4dKSlL2IdTw-hi_X3vFuOdAaJR0kVk74",

    // Bot Prefix
    prefix: "!",

    // Channel ID where suggestions will be sent
    suggestionChannelId: "1491873624414490714",

    // Channel ID for Logs
    logChannelId: "1460264224797495477", // Replace with your log channel ID

    // Cooldown in seconds between suggestions
    cooldown: 300, // 5 minutes

    // Admin Role IDs (Optional - for future use)
    adminRoles: [],

    // Embed Configuration
    embeds: {
        // Main Suggest Command Embed
        suggest: {
            title: "نظام الاقتراحات",
            description: `> **اضغط على الزر أدناه لإرسال اقتراحك وشاركونا أفكاركم المبدعة!**

**──────────────────────────────**
{emoji_user} **إحصائيات الاقتراحات:**
\`تم تقديم {suggest_count} اقتراح حتى الآن\`

{emoji_rules} **القواعد والقيود:**
\`تنبيه: يوجد نظام انتظار مدته {time} بين كل اقتراح\`
**──────────────────────────────**`,
            color: "#ff0000", // Red
            footer: "نظام الاقتراحات المتطور"
        },
        // Suggestion Submission Embed
        submission: {
            color: "#ff0000", // Red
            authorName: "اقتراح جديد",
            footer: "HN Suggestions"
        }
    },

    // Images
    images: {
        logo: "https://d.top4top.io/p_3657pvr9u1.png", // Replace with your logo URL
        banner: "https://c.top4top.io/p_3657a4lwr1.png" // Replace with your banner URL
    },

    // Messages
    messages: {
        cooldown: "{emoji} | يرجى الانتظار **{time}** قبل إرسال اقتراح آخر.",
        dmAndEphemeralConfirmation: "{emoji} | تم إرسال اقتراحك بنجاح إلى الإدارة!",
        error: "{emoji} | حدث خطأ أثناء معالجة طلبك."
    },

    // Voting System (Buttons)
    voting: {
        enabled: true, // Enable/Disable voting buttons
        upvoteLabel: "مع",
        downvoteLabel: "ضد",
        // Button Styles: Primary, Secondary, Success, Danger
        upvoteStyle: "Success", // Green
        downvoteStyle: "Danger"   // Red
    },

    // Auto Threads System
    threads: {
        enabled: true, // Auto create threads for discussion
        staffRoleId: "1403195915124211719", // Role ID to be added to the thread automatically
        message: "👋 **حياكم الله في مناقشة الاقتراح!**\nشاركونا آرائكم واقتراحاتكم حول هذا الموضوع هنا بكل حرية.\nيرجى الالتزام بقوانين السيرفر واحترام الجميع. 🌹"
    },

    // Emoji Configuration
    emojis: {
        suggestTitle: "1494597838720733345",
        suggestButton: "1494597838720733345",
        submissionTitle: "📝",
        success: "✅",
        error: "❌",
        wait: "⏱️",
        stats: "📊",
        cooldown: "⏳",
        rules: "1494597915375698042",
        user: "1494597721745522729",
        logCmd: "📋",
        logSuggestion: "📝",
        logVote: "🗳️",
        warn: "⚠️",
        dm: "📬",
        pin: "📌",
        detail: "📝",
        image: "🖼️",
        author: "1494597721745522729",
        time: "🕒",
        // Voting Buttons (If not using custom labels)
        upvote: "✅",
        downvote: "❌"
    }
};
