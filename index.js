const { Client, GatewayIntentBits, Partials, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, InteractionType, ChannelType, ContainerBuilder, MessageFlags, SectionBuilder, ThumbnailBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, SeparatorBuilder, SeparatorSpacingSize, TextDisplayBuilder } = require('discord.js');
const config = require('./config.js');
const fs = require('fs');
const path = require('path');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Channel]
});

// Cooldown Map: userId -> timestamp
const cooldowns = new Map();

// ---------------------------------------------------------
// Helper: Manage Suggestion Count
// ---------------------------------------------------------
const COUNTER_FILE = path.join(__dirname, 'suggestions.json');

function getSuggestionCount() {
    try {
        if (!fs.existsSync(COUNTER_FILE)) {
            fs.writeFileSync(COUNTER_FILE, JSON.stringify({ count: 0 }));
            return 0;
        }
        const data = JSON.parse(fs.readFileSync(COUNTER_FILE));
        return data.count || 0;
    } catch (error) {
        console.error("Error reading suggestion count:", error);
        return 0;
    }
}

function incrementSuggestionCount() {
    try {
        let count = getSuggestionCount();
        count++;
        fs.writeFileSync(COUNTER_FILE, JSON.stringify({ count }));
        return count;
    } catch (error) {
        console.error("Error incrementing suggestion count:", error);
        return 0;
    }
}

// ---------------------------------------------------------
// Helper: Format Time
// ---------------------------------------------------------
function formatCooldown(seconds) {
    if (seconds >= 3600) {
        return `${Math.floor(seconds / 3600)} ساعة`;
    } else if (seconds >= 60) {
        return `${Math.floor(seconds / 60)} دقيقة`;
    } else {
        return `${seconds} ثانية`;
    }
}

// ---------------------------------------------------------
// Helper: Parse Emoji (Unicode or Custom Discord Emoji)
// ---------------------------------------------------------
function parseEmoji(emojiStr) {
    if (!emojiStr) return null;
    const customMatch = emojiStr.match(/<a?:\w+:(\d+)>/);
    if (customMatch) {
        return { id: customMatch[1] };
    }
    // If it's just a numeric ID
    if (/^\d+$/.test(emojiStr)) {
        return { id: emojiStr };
    }
    return emojiStr;
}

// ---------------------------------------------------------
// Helper: Render Emoji for Text (Titles/Descriptions)
// ---------------------------------------------------------
function renderEmoji(emojiStr) {
    if (!emojiStr) return "";
    // If it's just a numeric ID, format it for Discord to render as an icon
    if (/^\d+$/.test(emojiStr)) {
        return `<:emoji:${emojiStr}>`;
    }
    return emojiStr;
}

// ---------------------------------------------------------
// Helper: Components V2 Builder
// ---------------------------------------------------------
function createV2Message({ title, description, color, topImage = config.images.logo, bottomImage, footer, components = [] }) {
    const container = new ContainerBuilder()
        .setAccentColor(color || 0xff0000);

    // 1. Top Section: Title + Description on left, Logo Thumbnail on right
    const mainSection = new SectionBuilder();
    
    if (title) {
        mainSection.addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${title}`));
    }
    if (description) {
        mainSection.addTextDisplayComponents(new TextDisplayBuilder().setContent(description));
    }

    if (topImage) {
        mainSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(topImage));
    }

    container.addSectionComponents(mainSection);

    // 1.5. Separator (Line) between text and banner
    container.addSeparatorComponents(
        new SeparatorBuilder()
            .setSpacing(SeparatorSpacingSize.Small)
            .setDivider(true)
    );

    // 2. Banner: Large Media Gallery (Full width)
    if (bottomImage) {
        container.addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(
                new MediaGalleryItemBuilder().setURL(bottomImage)
            )
        );
    }

    // 3. Footer: Text Display at bottom
    if (footer) {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`*${footer}*`));
    }

    // Add Action Rows if provided
    if (components && components.length > 0) {
        components.forEach(row => {
            container.addActionRowComponents((v2Row) => {
                return v2Row.setComponents(row.components);
            });
        });
    }

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2
    };
}

// ---------------------------------------------------------
// Helper: Logging System
// ---------------------------------------------------------
async function logToChannel(guild, title, description, color = "#00ff00") {
    if (!config.logChannelId) return;
    const channel = guild.channels.cache.get(config.logChannelId);
    if (channel) {
        try {
            const v2Msg = createV2Message({
                title: title,
                description: description,
                color: color ? parseInt(color.replace('#', '0x')) : 0x00ff00,
                topImage: config.images.logo
            });
            await channel.send(v2Msg);
        } catch (error) {
            console.error("Error sending log:", error);
        }
    }
}

client.once('clientReady', () => {
    console.log(`Logged in as ${client.user.tag}!`);
});

// Command Handler
client.on('messageCreate', async message => {
    if (message.author.bot || !message.content.startsWith(config.prefix)) return;

    const args = message.content.slice(config.prefix.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'suggest') {
        const count = getSuggestionCount();
        const cooldownText = formatCooldown(config.cooldown);

        let description = config.embeds.suggest.description
            .replace('{suggest_count}', count)
            .replace('{time}', cooldownText)
            .replace('{emoji_suggest}', renderEmoji(config.emojis.suggestTitle))
            .replace('{emoji_user}', renderEmoji(config.emojis.user))
            .replace('{emoji_rules}', renderEmoji(config.emojis.rules));

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('open_suggest_modal')
                    .setLabel('اقترح')
                    .setEmoji(parseEmoji(config.emojis.suggestButton))
                    .setStyle(ButtonStyle.Primary)
            );

        const v2Msg = createV2Message({
            title: `${renderEmoji(config.emojis.suggestTitle)} ${config.embeds.suggest.title}`,
            description: description,
            color: parseInt(config.embeds.suggest.color.replace('#', '0x')),
            topImage: config.images.logo,
            bottomImage: config.images.banner,
            footer: config.embeds.suggest.footer,
            components: [row]
        });

        await message.channel.send(v2Msg);

        // Log Main Embed Creation
        logToChannel(
            message.guild, 
            `${renderEmoji(config.emojis.logCmd)} | استخدام أمر التقديم`, 
            `قام **${message.author.tag}** بطلب قائمة الاقتراحات.`,
            "#00ff00"
        );
    } else if (command === 'votes') {
        const hasPermission = message.member.permissions.has('Administrator') || 
            (config.adminRoles && config.adminRoles.some(id => message.member.roles.cache.has(id)));

        if (!hasPermission) {
            const failMsg = createV2Message({
                title: `${renderEmoji(config.emojis.error)} | لا تملك صلاحية`,
                description: "ليس لديك الصلاحيات الكافية لاستخدام هذا الأمر.",
                color: 0xff0000
            });
            return message.reply(failMsg);
        }

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('confirm_reset_votes')
                    .setLabel('نعم، تصفير المصوتين')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId('cancel_reset_votes')
                    .setLabel('تراجع')
                    .setStyle(ButtonStyle.Secondary)
            );

        const v2Msg = createV2Message({
            title: `${renderEmoji(config.emojis.warn)} | تحذير`,
            description: "### سيتم حذف جميع المصوتين من قاعدة البيانات!\n\nهل أنت متأكد من رغبتك في تصفير جميع المصوتين؟ لا يمكن التراجع عن هذا الإجراء.",
            color: 0xffcc00,
            components: [row]
        });

        await message.reply(v2Msg);
    }
});

// Interaction Handler
client.on('interactionCreate', async interaction => {
    if (interaction.isButton()) {
        if (interaction.customId === 'open_suggest_modal') {
            // Check Cooldown
            if (cooldowns.has(interaction.user.id)) {
                const expirationTime = cooldowns.get(interaction.user.id) + config.cooldown * 1000;
                const now = Date.now();

                if (now < expirationTime) {
                    const timeLeft = Math.ceil((expirationTime - now) / 1000);
                    const coolMsg = config.messages.cooldown
                        .replace('{time}', formatCooldown(timeLeft))
                        .replace('{emoji}', renderEmoji(config.emojis.wait));
                    
                    const v2Msg = createV2Message({
                        title: `${renderEmoji(config.emojis.wait)} | وقت انتظار`,
                        description: coolMsg,
                        color: 0xff0000
                    });
                    v2Msg.flags |= MessageFlags.Ephemeral;
                    return interaction.reply(v2Msg);
                }
            }

            // Show Modal
            const modal = new ModalBuilder()
                .setCustomId('suggestion_modal')
                .setTitle('تقديم اقتراح');

            const titleInput = new TextInputBuilder()
                .setCustomId('suggest_title')
                .setLabel("عنوان الاقتراح")
                .setStyle(TextInputStyle.Short)
                .setRequired(true);

            const descInput = new TextInputBuilder()
                .setCustomId('suggest_description')
                .setLabel("وصف الاقتراح")
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(true);

            const imageInput = new TextInputBuilder()
                .setCustomId('suggest_image')
                .setLabel("رابط صورة (اختياري)")
                .setStyle(TextInputStyle.Short)
                .setRequired(false);

            const firstActionRow = new ActionRowBuilder().addComponents(titleInput);
            const secondActionRow = new ActionRowBuilder().addComponents(descInput);
            const thirdActionRow = new ActionRowBuilder().addComponents(imageInput);

            modal.addComponents(firstActionRow, secondActionRow, thirdActionRow);

            await interaction.showModal(modal);
        } else if (interaction.customId === 'vote_up' || interaction.customId === 'vote_down') {
            await handleVote(interaction);
        } else if (interaction.customId === 'confirm_reset_votes') {
            const hasPermission = interaction.member.permissions.has('Administrator') || 
                (config.adminRoles && config.adminRoles.some(id => interaction.member.roles.cache.has(id)));

            if (!hasPermission) return interaction.reply({ content: "ليس لديك صلاحية.", ephemeral: true });

            try {
                fs.writeFileSync(VOTES_FILE, JSON.stringify({}));
                
                const successMsg = createV2Message({
                    title: `${renderEmoji(config.emojis.success)} | تم التصفير`,
                    description: "تم تصفير جميع المصوتين بنجاح من قاعدة البيانات.",
                    color: 0x00ff00
                });
                await interaction.update(successMsg);

                logToChannel(
                    interaction.guild,
                    `${renderEmoji(config.emojis.logCmd)} | تصفير المصوتين`,
                    `قام **${interaction.user.tag}** بتصفير جميع المصوتين في السيرفر.`,
                    "#ff0000"
                );
            } catch (err) {
                console.error(err);
                await interaction.reply({ content: "حدث خطأ أثناء تصفير المصوتين.", ephemeral: true });
            }
        } else if (interaction.customId === 'cancel_reset_votes') {
            const cancelMsg = createV2Message({
                title: `${renderEmoji(config.emojis.error)} | تم الإلغاء`,
                description: "تم إلغاء عملية تصفير المصوتين.",
                color: 0xff0000
            });
            await interaction.update(cancelMsg);
        }
    } else if (interaction.type === InteractionType.ModalSubmit) {
        if (interaction.customId === 'suggestion_modal') {
            await interaction.deferReply({ ephemeral: true }).catch(() => {});
            
            try {
                const title = interaction.fields.getTextInputValue('suggest_title');
                const description = interaction.fields.getTextInputValue('suggest_description');
                const imageUrl = interaction.fields.getTextInputValue('suggest_image');

                const channel = interaction.guild.channels.cache.get(config.suggestionChannelId);
                if (!channel) {
                    return interaction.editReply({
                        content: config.messages.error.replace('{emoji}', renderEmoji(config.emojis.error)),
                    });
                }

                const descriptionText = `
${renderEmoji(config.emojis.pin)} **عنوان الاقتراح:**
> \`${title}\`

${renderEmoji(config.emojis.detail)} **تفاصيل الاقتراح:**
${description}

**──────────────────────────────**
${renderEmoji(config.emojis.image)} **المرفقات:** ${imageUrl ? `[اضغط هنا لمشاهدة المرفق](${imageUrl})` : "لا يوجد"}
${renderEmoji(config.emojis.author)} **بواسطة:** ${interaction.user.toString()}
${renderEmoji(config.emojis.time)} **الارسال:** <t:${Math.floor(Date.now() / 1000)}:R>
`;

                let components = [];
                if (config.voting.enabled) {
                    const voteRow = new ActionRowBuilder()
                        .addComponents(
                            new ButtonBuilder()
                                .setCustomId('vote_up')
                                .setLabel(`${config.voting.upvoteLabel} (0)`)
                                .setEmoji(parseEmoji(config.emojis.upvote))
                                .setStyle(config.voting.upvoteStyle === "Success" ? ButtonStyle.Success : ButtonStyle.Primary),
                            new ButtonBuilder()
                                .setCustomId('vote_down')
                                .setLabel(`${config.voting.downvoteLabel} (0)`)
                                .setEmoji(parseEmoji(config.emojis.downvote))
                                .setStyle(config.voting.downvoteStyle === "Danger" ? ButtonStyle.Danger : ButtonStyle.Secondary)
                        );
                    components.push(voteRow);
                }

                const v2Msg = createV2Message({
                    title: `${renderEmoji(config.emojis.submissionTitle)} اقتراح جديد`,
                    description: descriptionText,
                    color: parseInt(config.embeds.submission.color.replace('#', '0x')),
                    topImage: config.images.logo,
                    bottomImage: (imageUrl && (imageUrl.match(/\.(jpeg|jpg|gif|png)$/) != null || imageUrl.startsWith('http'))) ? imageUrl : config.images.banner,
                    footer: config.embeds.submission.footer,
                    components: components
                });

                const suggestionMsg = await channel.send(v2Msg);

                if (config.voting.enabled) {
                    saveVote(suggestionMsg.id, [], [], interaction.user.id);
                }

                incrementSuggestionCount();
                cooldowns.set(interaction.user.id, Date.now());

                // Success Response: Reply to user as soon as suggestion is sent
                const confirmMsg = createV2Message({
                    title: `${renderEmoji(config.emojis.success)} | نجاح`,
                    description: config.messages.dmAndEphemeralConfirmation.replace('{emoji}', renderEmoji(config.emojis.success)),
                    color: 0x00ff00
                });
                await interaction.editReply(confirmMsg).catch(() => {});

                // Background Stuff: Private DM and Threads (done after the reply to avoid hanging)
                if (config.threads.enabled) {
                    (async () => {
                        let threadUrl = null;
                        try {
                            const threadName = `${interaction.user.username} - ${title}`.substring(0, 100);
                            const thread = await channel.threads.create({
                                name: threadName,
                                autoArchiveDuration: 1440,
                                type: ChannelType.PrivateThread,
                                reason: 'Private suggestion discussion'
                            });

                            await thread.members.add(interaction.user.id).catch(() => {});
                            threadUrl = thread.url;

                            // Send Welcome Message immediately
                            let threadMsg = `${config.threads.message}\n\n🔗 **رابط الاقتراح:** ${suggestionMsg.url}`;
                            if (config.threads.staffRoleId) {
                                threadMsg += `\n\n🔔 **تنبيه الإدارة:** <@&${config.threads.staffRoleId}>`;
                            }
                            await thread.send({ content: threadMsg }).catch(() => {});

                            // Now add Staff in the background
                            if (config.threads.staffRoleId) {
                                try {
                                    const role = interaction.guild.roles.cache.get(config.threads.staffRoleId);
                                    if (role) {
                                        await interaction.guild.members.fetch().catch(() => {});
                                        const members = role.members;
                                        for (const [memberId, member] of members) {
                                            await thread.members.add(memberId).catch(() => {});
                                        }
                                    }
                                } catch (err) {}
                            }

                            // Send DM to user
                            try {
                                let dmMessage = config.messages.dmAndEphemeralConfirmation.replace('{emoji}', renderEmoji(config.emojis.success));
                                if (threadUrl) {
                                    dmMessage += `\n\n🔗 **يمكنك متابعة حالة اقتراحك والتواصل مع الإدارة عبر الرابط التالي:**\n${threadUrl}`;
                                }
                                const v2DM = createV2Message({
                                    title: `${renderEmoji(config.emojis.dm)} | تحديث الاقتراح`,
                                    description: dmMessage,
                                    color: 0x0099ff
                                });
                                await interaction.user.send(v2DM).catch(() => {});
                            } catch (err) {}
                        } catch (error) {
                            console.error("Error in background thread processing:", error);
                        }
                    })();
                } else {
                    // Just simple DM if no threads
                    try {
                        let dmMessage = config.messages.dmAndEphemeralConfirmation.replace('{emoji}', renderEmoji(config.emojis.success));
                        const v2DM = createV2Message({
                            title: `${renderEmoji(config.emojis.dm)} | تحديث الاقتراح`,
                            description: dmMessage,
                            color: 0x0099ff
                        });
                        await interaction.user.send(v2DM).catch(() => {});
                    } catch (err) {}
                }

                logToChannel(
                    interaction.guild,
                    `${renderEmoji(config.emojis.logSuggestion)} | اقتراح جديد`,
                    `قام **${interaction.user.tag}** بإرسال اقتراح جديد.\n\n**العنوان:** ${title}\n**القناة:** <#${config.suggestionChannelId}>`,
                    "#ffff00"
                );
            } catch (error) {
                console.error("Error processing modal submit:", error);
                await interaction.editReply({
                    content: config.messages.error.replace('{emoji}', renderEmoji(config.emojis.error)),
                }).catch(() => {});
            }
        }
    }
});

// ---------------------------------------------------------
// Helper: Voting System
// ---------------------------------------------------------
const VOTES_FILE = path.join(__dirname, 'votes.json');

function getVotes(messageId) {
    try {
        if (!fs.existsSync(VOTES_FILE)) {
            fs.writeFileSync(VOTES_FILE, JSON.stringify({}));
            return { up: [], down: [], authorId: null };
        }
        const data = JSON.parse(fs.readFileSync(VOTES_FILE));
        return data[messageId] || { up: [], down: [], authorId: null };
    } catch (error) {
        console.error("Error reading votes:", error);
        return { up: [], down: [], authorId: null };
    }
}

function saveVote(messageId, up, down, authorId = null) {
    try {
        let allVotes = {};
        if (fs.existsSync(VOTES_FILE)) {
            allVotes = JSON.parse(fs.readFileSync(VOTES_FILE));
        }
        // Preserve existing authorId if not provided
        const existing = allVotes[messageId] || {};
        allVotes[messageId] = {
            up,
            down,
            authorId: authorId || existing.authorId
        };
        fs.writeFileSync(VOTES_FILE, JSON.stringify(allVotes));
    } catch (error) {
        console.error("Error saving votes:", error);
    }
}

async function handleVote(interaction) {
    try {
        const messageId = interaction.message.id;
        const userId = interaction.user.id;
        const type = interaction.customId === 'vote_up' ? 'up' : 'down';

        let { up, down, authorId } = getVotes(messageId);

        // Prevent Self-Voting
        if (authorId && userId === authorId) {
            const failMsg = createV2Message({
                title: `${renderEmoji(config.emojis.warn)} | لا يمكنك التصويت`,
                description: "لا يمكنك التصويت لنفسك!",
                color: 0xffcc00
            });
            failMsg.flags |= MessageFlags.Ephemeral;
            return interaction.reply(failMsg);
        }

        // Remove from both first to allow switching
        const wasUp = up.includes(userId);
        const wasDown = down.includes(userId);

        up = up.filter(id => id !== userId);
        down = down.filter(id => id !== userId);

        let action = "removed";

        // Add to new selection (if they didn't just uncick the same button - optional, implementing simple switch here)
        // Actually, let's just force switch.
        if (type === 'up') {
            if (!wasUp) { up.push(userId); action = "voted_up"; }
            else action = "removed_up";
        } else {
            if (!wasDown) { down.push(userId); action = "voted_down"; }
            else action = "removed_down";
        }

        // Simpler logic: Always set vote, no toggle off for now unless specifically requested. 
        // Reverting to simple switch logic:
        if (type === 'up' && wasUp) { /* Optional: Toggle off? Let's keep it simple: Ensure added */ }
        // Let's stick to the previous simple logic: Switch vote.
        // Re-reset to be sure
        up = up.filter(id => id !== userId);
        down = down.filter(id => id !== userId);

        if (type === 'up') up.push(userId);
        else down.push(userId);

        saveVote(messageId, up, down, authorId);

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('vote_up')
                    .setLabel(`${config.voting.upvoteLabel} (${up.length})`)
                    .setEmoji(parseEmoji(config.emojis.upvote))
                    .setStyle(config.voting.upvoteStyle === "Success" ? ButtonStyle.Success : ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('vote_down')
                    .setLabel(`${config.voting.downvoteLabel} (${down.length})`)
                    .setEmoji(parseEmoji(config.emojis.downvote))
                    .setStyle(config.voting.downvoteStyle === "Danger" ? ButtonStyle.Danger : ButtonStyle.Secondary)
            );

        // Update Message (Rebuild using our robust helper)
        const originalContainer = interaction.message.components[0];
        
        // In the new layout:
        // components[0] is the main section containing text and thumbnail
        const mainSection = originalContainer.components.find(c => c.type === 26); // Section
        const textComponents = mainSection ? mainSection.components.filter(c => c.type === 27) : [];
        
        const titleText = textComponents[0]?.content?.replace('### ', '') || '';
        const descriptionText = textComponents[1]?.content || '';
        
        // Find existing footer (it's a direct TextDisplay in the container)
        let footerText = '';
        const footerComp = originalContainer.components.find(c => c.type === 27 && c.content.startsWith('*') && c.content.endsWith('*'));
        if (footerComp) {
            footerText = footerComp.content.slice(1, -1);
        }

        // Extract images
        let topImageUrl = mainSection?.accessory?.url || config.images.logo;
        
        // Gallery for banner
        const gallery = originalContainer.components.find(c => c.type === 28); // Media Gallery
        let bottomImageUrl = gallery?.components?.[0]?.url || null;

        const v2Msg = createV2Message({
            title: titleText,
            description: descriptionText,
            color: parseInt(config.embeds.submission.color.replace('#', '0x')),
            topImage: topImageUrl,
            bottomImage: bottomImageUrl,
            footer: footerText || config.embeds.submission.footer,
            components: [row]
        });

        await interaction.update(v2Msg);

        // Confirmation Message
        const successMsg = createV2Message({
            title: `${renderEmoji(config.emojis.success)} | نجاح`,
            description: 'تم احتساب تصويتك بنجاح!',
            color: 0x00ff00
        });
        successMsg.flags |= MessageFlags.Ephemeral;
        await interaction.followUp(successMsg);

        // Log Vote
        logToChannel(
            interaction.guild,
            `${renderEmoji(config.emojis.logVote)} | تسجيل تصويت`,
            `قام **${interaction.user.tag}** بالتصويت **${type === 'up' ? 'مع ✅' : 'ضد ❌'}** على اقتراح.\n\n**رابط الاقتراح:** ${interaction.message.url}`,
            type === 'up' ? "#00ff00" : "#ff0000"
        );

    } catch (error) {
        console.error("Error handling vote:", error);
        const errMsg = createV2Message({ title: `${renderEmoji(config.emojis.error)} | خطأ`, description: "حدث خطأ أثناء التصويت.", color: 0xff0000 });
        errMsg.flags |= MessageFlags.Ephemeral;
        if (interaction.deferred || interaction.replied) {
            await interaction.editReply(errMsg);
        } else {
            await interaction.reply(errMsg);
        }
    }
}

client.login(config.token);
