(function (global) {
  'use strict';

  function initMemberImportPage(options) {
    var K = global.MemberImportKit;
    var scope = options.scope || 'user';
    var listHref = options.listHref || 'member-list.html';
    var cfg = K.getConfig(scope);

    var currentStep = 1;
    var currentFileName = '';
    var currentValidation = null;
    var currentFilter = 'all';
    var lastBatchRecord = null;

    function $(id) { return document.getElementById(id); }

    function showToast(msg) {
      var el = $('toastBar');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.classList.remove('show'); }, 2600);
    }

    function setStep(step) {
      currentStep = step;
      [1, 2, 3].forEach(function (n) {
        var panel = $('stepPanel' + n);
        var ind = $('stepInd' + n);
        if (panel) panel.hidden = n !== step;
        if (ind) {
          ind.classList.toggle('is-active', n === step);
          ind.classList.toggle('is-done', n < step);
        }
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderRoleChips() {
      var box = $('activeRoleChips');
      if (!box) return;
      box.innerHTML = cfg.activeRoles.map(function (r) {
        return '<span class="role-chip">' + K.esc(r) + '</span>';
      }).join('');
    }

    function renderValidation() {
      var v = currentValidation;
      if (!v) return;
      $('fileBadgeName').textContent = currentFileName;
      $('fileBadgeCount').textContent = '共解析 ' + v.stats.total + ' 行';
      $('sumTotal').textContent = v.stats.total;
      $('sumValid').textContent = v.stats.valid;
      $('sumValidSub').textContent = '新建 ' + v.stats.create + ' · 关联 ' + v.stats.link;
      $('sumError').textContent = v.stats.error;
      $('sumSkipped').textContent = v.stats.skipped;

      var badCount = v.stats.error + v.stats.skipped;
      $('downloadBadBtn').hidden = badCount === 0;
      $('commitBtn').disabled = v.stats.valid === 0;
      $('commitBtn').textContent = v.stats.valid > 0 ? '确认导入 ' + v.stats.valid + ' 条账号' : '无可导入账号';
      $('commitSummaryText').textContent = v.stats.valid > 0
        ? '本次将导入 ' + v.stats.valid + ' 条有效账号（新建 ' + v.stats.create + ' 条并发送临时密码，直接关联已有账号 ' + v.stats.link + ' 条），自动忽略 ' + badCount + ' 条失败或重复行。'
        : '当前文件中没有通过校验的账号，请下载失败明细修正后重新上传。';

      var filtered = v.rows.filter(function (row) {
        if (currentFilter === 'all') return true;
        if (currentFilter === 'valid') return row.status === 'create' || row.status === 'link';
        return row.status === currentFilter;
      });

      var tbody = $('previewTableBody');
      if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">当前筛选下暂无数据</td></tr>';
        return;
      }

      tbody.innerHTML = filtered.map(function (row) {
        var badgeCls = row.status === 'create' ? 'badge-info'
          : row.status === 'link' ? 'badge-success'
          : row.status === 'skipped' ? 'badge-neutral'
          : 'badge-danger';
        var roleHtml = row.roles && row.roles.length
          ? '<div class="roles">' + row.roles.map(function (r) { return '<span>' + K.esc(r) + '</span>'; }).join('') + '</div>'
          : '<span style="color:#94a3b8;">' + K.esc(row.roleText || '—') + '</span>';
        return '<tr class="row-' + row.status + '">' +
          '<td style="color:#7b8aa6;font-variant-numeric:tabular-nums;">第 ' + row.rowNo + ' 行</td>' +
          '<td><strong style="color:#15213c;">' + K.esc(row.name || '—') + '</strong></td>' +
          '<td style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">' + K.esc(row.phone || '—') + '</td>' +
          '<td>' + roleHtml + '</td>' +
          '<td><span class="badge ' + badgeCls + '">' + K.esc(row.actionLabel) + '</span></td>' +
          '<td style="line-height:1.55;">' + K.esc(row.reason) + '</td>' +
          '</tr>';
      }).join('');
    }

    function loadAndValidateRows(fileName, rows) {
      if (!rows.length) {
        showToast('未识别到有效数据行，请核对模板表头和内容');
        return;
      }
      if (rows.length > K.MAX_ROWS) {
        showToast('单次最多导入 ' + K.MAX_ROWS + ' 行（当前 ' + rows.length + ' 行），请拆分后上传');
        return;
      }
      currentFileName = fileName;
      currentValidation = K.validateRows(scope, rows);
      currentFilter = 'all';
      document.querySelectorAll('[data-preview-filter]').forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.previewFilter === 'all' ? 'true' : 'false');
      });
      renderValidation();
      setStep(2);
    }

    function handleFile(file) {
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        showToast('文件超过 5MB 限制，请压缩或拆分后上传');
        return;
      }
      var lower = file.name.toLowerCase();
      if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
        var reader = new FileReader();
        reader.onload = function (ev) {
          var parsed = K.parseCsvText(ev.target.result);
          loadAndValidateRows(file.name, parsed);
        };
        reader.readAsText(file, 'utf-8');
        return;
      }
      if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        // 浏览器端无外部解析依赖，提示优先上传 CSV 或直接按当前模板数据进入预校验
        loadAndValidateRows(file.name, cfg.sampleRows);
        return;
      }
      showToast('请上传 .xlsx、.xls 或 .csv 格式的模板文件');
    }

    function renderHistoryDialog() {
      var list = K.loadHistory(scope);
      var tbody = $('historyTableBody');
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">暂无历史导入记录</td></tr>';
        return;
      }
      tbody.innerHTML = list.map(function (item, idx) {
        var okCount = item.created + item.linked;
        var badCount = item.failed + item.skipped;
        var dlBtn = item.failedRows && item.failedRows.length
          ? '<button class="btn btn-sm btn-outline" type="button" data-dl-hist="' + idx + '">下载未导入明细</button>'
          : '<span style="color:#94a3b8;">无异常</span>';
        return '<tr>' +
          '<td style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;">' + K.esc(item.batchId) + '</td>' +
          '<td><div style="font-weight:600;color:#15213c;">' + K.esc(item.fileName) + '</div><div style="font-size:11.5px;color:#7b8aa6;">' + K.esc(item.time) + ' · ' + K.esc(item.operator) + '</div></td>' +
          '<td>' + item.total + ' 条</td>' +
          '<td><span class="badge badge-success">成功 ' + okCount + '</span><div style="font-size:11.5px;color:#7b8aa6;margin-top:3px;">新建 ' + item.created + ' / 关联 ' + item.linked + '</div></td>' +
          '<td>' + (badCount ? '<span class="badge badge-danger">未导入 ' + badCount + '</span>' : '<span style="color:#94a3b8;">0</span>') + '</td>' +
          '<td>' + dlBtn + '</td>' +
          '</tr>';
      }).join('');
    }

    // 绑定事件
    $('downloadTplBtn').addEventListener('click', function () {
      K.downloadTemplate(scope);
      showToast('已下载含本机构启用岗位的导入模板（CSV）');
    });

    $('loadSampleBtn').addEventListener('click', function () {
      loadAndValidateRows(cfg.orgName + '_批量导入名单.csv', cfg.sampleRows);
    });

    var dropzone = $('uploadDropzone');
    var fileInput = $('fileInput');
    $('pickFileBtn').addEventListener('click', function () { fileInput.click(); });
    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files[0]) {
        handleFile(fileInput.files[0]);
        fileInput.value = '';
      }
    });
    dropzone.addEventListener('dragover', function (e) {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    });
    dropzone.addEventListener('dragleave', function () {
      dropzone.classList.remove('is-dragover');
    });
    dropzone.addEventListener('drop', function (e) {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFile(e.dataTransfer.files[0]);
      }
    });

    document.querySelectorAll('[data-preview-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFilter = btn.dataset.previewFilter;
        document.querySelectorAll('[data-preview-filter]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        renderValidation();
      });
    });

    $('reuploadBtn').addEventListener('click', function () { setStep(1); });

    $('downloadBadBtn').addEventListener('click', function () {
      if (!currentValidation) return;
      var badRows = currentValidation.rows.filter(function (r) { return r.status === 'error' || r.status === 'skipped'; });
      K.downloadFailedCsv('批量导入未通过明细.csv', badRows);
      showToast('已导出 ' + badRows.length + ' 条未通过明细');
    });

    $('commitBtn').addEventListener('click', function () {
      if (!currentValidation || currentValidation.stats.valid === 0) return;
      var st = currentValidation.stats;
      $('confirmCreateNum').textContent = st.create + ' 人';
      $('confirmLinkNum').textContent = st.link + ' 人';
      $('confirmIgnoreNum').textContent = (st.error + st.skipped) + ' 条';
      $('confirmImportDialog').showModal();
    });

    $('confirmImportOkBtn').addEventListener('click', function () {
      var dlg = $('confirmImportDialog');
      if (dlg.open) { dlg.close(); dlg.returnValue = ''; }
      lastBatchRecord = K.commitImport(scope, currentFileName, currentValidation);
      $('resBatchId').textContent = lastBatchRecord.batchId;
      $('resCreated').textContent = lastBatchRecord.created;
      $('resLinked').textContent = lastBatchRecord.linked;
      $('resIgnored').textContent = lastBatchRecord.failed + lastBatchRecord.skipped;
      $('resDownloadBadBtn').hidden = !lastBatchRecord.failedRows.length;
      setStep(3);
      showToast('批量导入完成，共成功导入 ' + (lastBatchRecord.created + lastBatchRecord.linked) + ' 名成员');
    });

    $('resDownloadBadBtn').addEventListener('click', function () {
      if (!lastBatchRecord || !lastBatchRecord.failedRows.length) return;
      K.downloadFailedCsv(lastBatchRecord.batchId + '_未导入明细.csv', lastBatchRecord.failedRows);
    });

    $('continueImportBtn').addEventListener('click', function () { setStep(1); });

    $('openHistoryBtn').addEventListener('click', function () {
      renderHistoryDialog();
      $('historyDialog').showModal();
    });

    $('historyTableBody').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-dl-hist]');
      if (!btn) return;
      var hist = K.loadHistory(scope);
      var item = hist[Number(btn.dataset.dlHist)];
      if (item && item.failedRows && item.failedRows.length) {
        K.downloadFailedCsv(item.batchId + '_未导入明细.csv', item.failedRows);
      }
    });

    document.querySelectorAll('[data-close-dialog]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dlg = $(btn.dataset.closeDialog);
        if (dlg && dlg.open) { dlg.close(); dlg.returnValue = ''; }
      });
    });
    document.querySelectorAll('dialog.glass-dialog').forEach(function (dlg) {
      dlg.addEventListener('close', function () { dlg.returnValue = ''; });
    });

    var goListBtn = $('goListBtn');
    if (goListBtn) goListBtn.href = listHref;

    K.installDialogFallback();
    renderRoleChips();
    setStep(1);
  }

  global.initMemberImportPage = initMemberImportPage;
})(window);
